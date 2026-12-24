import type { AuthenticatedUser, WorkspaceRole } from '@cadence/shared-types';
import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import type { ActiveWorkspaceMembership } from '../decorators/current-workspace-member.decorator';
import { WORKSPACE_ROLES_KEY } from '../decorators/workspace-roles.decorator';

type WorkspaceGuardedRequest = Request & {
  user?: AuthenticatedUser;
  workspaceMembership?: ActiveWorkspaceMembership;
};

@Injectable()
export class WorkspaceRoleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<WorkspaceGuardedRequest>();
    const user = request.user;

    if (!user?.id) {
      throw new UnauthorizedException('Authentication required');
    }

    const rawWorkspaceId = request.params?.workspaceId;
    const workspaceId = Array.isArray(rawWorkspaceId) ? rawWorkspaceId[0] : rawWorkspaceId;
    if (!workspaceId || !isUUID(workspaceId)) {
      throw new BadRequestException('Invalid workspaceId UUID');
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: {
        id: true,
        members: {
          where: { userId: user.id },
          select: {
            id: true,
            workspaceId: true,
            userId: true,
            role: true,
          },
          take: 1,
        },
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const membership = workspace.members[0];
    if (!membership) {
      throw new ForbiddenException('You do not have access to this workspace');
    }

    const requiredRoles = this.reflector.getAllAndOverride<WorkspaceRole[]>(WORKSPACE_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredRoles && requiredRoles.length > 0 && !requiredRoles.includes(membership.role)) {
      throw new ForbiddenException('Insufficient workspace permissions');
    }

    request.workspaceMembership = {
      id: membership.id,
      workspaceId: membership.workspaceId,
      userId: membership.userId,
      role: membership.role,
    };

    return true;
  }
}
