import { randomBytes } from 'node:crypto';
import {
  normalizeEmail,
  normalizeWorkspaceName,
  normalizeWorkspaceSlug,
  slugifyWorkspaceName,
  WORKSPACE_ROLE,
  WORKSPACE_VALIDATION,
  type DeleteWorkspaceResponse,
  type RemoveWorkspaceMemberResponse,
  type WorkspaceDetail,
  type WorkspaceMemberProfile,
  type WorkspaceRole,
  type WorkspaceSummary,
} from '@cadence/shared-types';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActiveWorkspaceMembership } from './decorators/current-workspace-member.decorator';
import { AddWorkspaceMemberDto } from './dto/add-workspace-member.dto';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceMemberRoleDto } from './dto/update-workspace-member-role.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import {
  toWorkspaceDetail,
  toWorkspaceMemberProfile,
  toWorkspaceSummary,
} from './mappers/workspace.mapper';

const USER_SUMMARY_SELECT = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

const WORKSPACE_DETAIL_INCLUDE = {
  members: {
    include: {
      user: {
        select: USER_SUMMARY_SELECT,
      },
    },
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
  },
  _count: {
    select: {
      members: true,
    },
  },
} satisfies Prisma.WorkspaceInclude;

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string): Promise<WorkspaceSummary[]> {
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId },
      orderBy: {
        workspace: {
          createdAt: 'asc',
        },
      },
      include: {
        workspace: {
          include: {
            _count: {
              select: {
                members: true,
              },
            },
          },
        },
      },
    });

    return memberships.map((membership) =>
      toWorkspaceSummary(membership.workspace, membership.role),
    );
  }

  async create(userId: string, dto: CreateWorkspaceDto): Promise<WorkspaceDetail> {
    const name = normalizeWorkspaceName(dto.name);
    const description = dto.description ?? null;
    const explicitSlug = dto.slug ? normalizeWorkspaceSlug(dto.slug) : undefined;

    if (explicitSlug) {
      const existing = await this.prisma.workspace.findUnique({
        where: { slug: explicitSlug },
        select: { id: true },
      });
      if (existing) {
        this.throwDuplicateSlugConflict();
      }
    }

    const slug = explicitSlug ?? (await this.generateUniqueSlug(name));

    try {
      const created = await this.createWorkspaceWithAdmin(userId, name, slug, description);
      return toWorkspaceDetail(created, WORKSPACE_ROLE.ADMIN);
    } catch (error) {
      if (this.isUniqueViolationOnField(error, 'slug')) {
        if (explicitSlug) {
          this.throwDuplicateSlugConflict();
        }
        // Retry once with a random suffix if an auto-generated slug collided concurrently.
        const fallbackSlug = this.appendSlugSuffix(slug);
        const retried = await this.createWorkspaceWithAdmin(
          userId,
          name,
          fallbackSlug,
          description,
        );
        return toWorkspaceDetail(retried, WORKSPACE_ROLE.ADMIN);
      }
      throw error;
    }
  }

  async getById(workspaceId: string, currentUserRole: WorkspaceRole): Promise<WorkspaceDetail> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: WORKSPACE_DETAIL_INCLUDE,
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    return toWorkspaceDetail(workspace, currentUserRole);
  }

  async update(
    workspaceId: string,
    currentUserRole: WorkspaceRole,
    dto: UpdateWorkspaceDto,
  ): Promise<WorkspaceDetail> {
    const data: Prisma.WorkspaceUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = normalizeWorkspaceName(dto.name);
    }

    if (dto.slug !== undefined) {
      const normalizedSlug = normalizeWorkspaceSlug(dto.slug);
      const conflict = await this.prisma.workspace.findUnique({
        where: { slug: normalizedSlug },
        select: { id: true },
      });
      if (conflict && conflict.id !== workspaceId) {
        this.throwDuplicateSlugConflict();
      }
      data.slug = normalizedSlug;
    }

    if (dto.description !== undefined) {
      data.description = dto.description;
    }

    if (Object.keys(data).length === 0) {
      return this.getById(workspaceId, currentUserRole);
    }

    try {
      const updated = await this.prisma.workspace.update({
        where: { id: workspaceId },
        data,
        include: WORKSPACE_DETAIL_INCLUDE,
      });

      return toWorkspaceDetail(updated, currentUserRole);
    } catch (error) {
      if (this.isUniqueViolationOnField(error, 'slug')) {
        this.throwDuplicateSlugConflict();
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Workspace not found');
      }
      throw error;
    }
  }

  async remove(workspaceId: string): Promise<DeleteWorkspaceResponse> {
    try {
      await this.prisma.workspace.delete({
        where: { id: workspaceId },
      });
      return { deleted: true };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Workspace not found');
      }
      throw error;
    }
  }

  async listMembers(workspaceId: string): Promise<WorkspaceMemberProfile[]> {
    const members = await this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: {
        user: {
          select: USER_SUMMARY_SELECT,
        },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });

    return members.map(toWorkspaceMemberProfile);
  }

  async addMember(
    workspaceId: string,
    dto: AddWorkspaceMemberDto,
  ): Promise<WorkspaceMemberProfile> {
    const email = normalizeEmail(dto.email);
    const targetUser = await this.prisma.user.findUnique({
      where: { email },
      select: USER_SUMMARY_SELECT,
    });

    if (!targetUser) {
      throw new NotFoundException({
        statusCode: 404,
        error: 'Not Found',
        message: 'No user account found with this email',
        details: [
          {
            field: 'email',
            message: 'No user account found with this email',
            code: 'userNotFound',
          },
        ],
      });
    }

    const existingMembership = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: targetUser.id,
        },
      },
      select: { id: true },
    });

    if (existingMembership) {
      this.throwDuplicateMemberConflict();
    }

    try {
      const created = await this.prisma.workspaceMember.create({
        data: {
          workspaceId,
          userId: targetUser.id,
          role: dto.role ?? WORKSPACE_ROLE.MEMBER,
        },
        include: {
          user: {
            select: USER_SUMMARY_SELECT,
          },
        },
      });

      return toWorkspaceMemberProfile(created);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        this.throwDuplicateMemberConflict();
      }
      throw error;
    }
  }

  async updateMemberRole(
    workspaceId: string,
    memberId: string,
    dto: UpdateWorkspaceMemberRoleDto,
  ): Promise<WorkspaceMemberProfile> {
    return this.prisma.$transaction(async (tx) => {
      const member = await tx.workspaceMember.findFirst({
        where: { id: memberId, workspaceId },
        include: {
          user: {
            select: USER_SUMMARY_SELECT,
          },
        },
      });

      if (!member) {
        throw new NotFoundException('Workspace member not found');
      }

      if (member.role === dto.role) {
        return toWorkspaceMemberProfile(member);
      }

      if (member.role === WORKSPACE_ROLE.ADMIN && dto.role === WORKSPACE_ROLE.MEMBER) {
        const adminCount = await tx.workspaceMember.count({
          where: { workspaceId, role: WORKSPACE_ROLE.ADMIN },
        });
        if (adminCount <= 1) {
          throw new BadRequestException({
            statusCode: 400,
            error: 'Bad Request',
            message: 'Cannot demote the last workspace admin',
            details: [
              {
                field: 'role',
                message: 'Workspace must have at least one admin',
                code: 'lastAdmin',
              },
            ],
          });
        }
      }

      const updated = await tx.workspaceMember.update({
        where: { id: member.id },
        data: { role: dto.role },
        include: {
          user: {
            select: USER_SUMMARY_SELECT,
          },
        },
      });

      return toWorkspaceMemberProfile(updated);
    });
  }

  async removeMember(
    workspaceId: string,
    memberId: string,
    actor: ActiveWorkspaceMembership,
  ): Promise<RemoveWorkspaceMemberResponse> {
    await this.prisma.$transaction(async (tx) => {
      const member = await tx.workspaceMember.findFirst({
        where: { id: memberId, workspaceId },
      });

      if (!member) {
        throw new NotFoundException('Workspace member not found');
      }

      if (actor.role !== WORKSPACE_ROLE.ADMIN && member.userId !== actor.userId) {
        throw new ForbiddenException('Only workspace admins can remove other members');
      }

      if (member.role === WORKSPACE_ROLE.ADMIN) {
        const adminCount = await tx.workspaceMember.count({
          where: { workspaceId, role: WORKSPACE_ROLE.ADMIN },
        });
        if (adminCount <= 1) {
          throw new BadRequestException(
            'Cannot remove the last workspace admin. Promote another member or delete the workspace.',
          );
        }
      }

      await tx.workspaceMember.delete({
        where: { id: member.id },
      });
    });

    return { removed: true };
  }

  private async createWorkspaceWithAdmin(
    userId: string,
    name: string,
    slug: string,
    description: string | null,
  ) {
    return this.prisma.$transaction((tx) =>
      tx.workspace.create({
        data: {
          name,
          slug,
          description,
          createdById: userId,
          members: {
            create: {
              userId,
              role: WORKSPACE_ROLE.ADMIN,
            },
          },
        },
        include: WORKSPACE_DETAIL_INCLUDE,
      }),
    );
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const rawSlug = slugifyWorkspaceName(name);
    const baseSlug = rawSlug.length >= WORKSPACE_VALIDATION.slug.minLength ? rawSlug : 'workspace';

    const existing = await this.prisma.workspace.findUnique({
      where: { slug: baseSlug },
      select: { id: true },
    });

    return existing ? this.appendSlugSuffix(baseSlug) : baseSlug;
  }

  private appendSlugSuffix(baseSlug: string): string {
    const suffix = randomBytes(2).toString('hex');
    const maxPrefixLength = WORKSPACE_VALIDATION.slug.maxLength - suffix.length - 1;
    const prefix = baseSlug.slice(0, maxPrefixLength).replace(/-+$/g, '') || 'ws';
    return `${prefix}-${suffix}`;
  }

  private isUniqueViolationOnField(error: unknown, field: string): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
      return false;
    }
    const target = error.meta?.target;
    return Array.isArray(target) ? target.includes(field) : true;
  }

  private throwDuplicateSlugConflict(): never {
    throw new ConflictException({
      statusCode: 409,
      error: 'Conflict',
      message: 'A workspace with this slug already exists',
      details: [
        {
          field: 'slug',
          message: 'A workspace with this slug already exists',
          code: 'uniqueSlug',
        },
      ],
    });
  }

  private throwDuplicateMemberConflict(): never {
    throw new ConflictException({
      statusCode: 409,
      error: 'Conflict',
      message: 'User is already a member of this workspace',
      details: [
        {
          field: 'email',
          message: 'User is already a member of this workspace',
          code: 'alreadyMember',
        },
      ],
    });
  }
}
