import {
  canTransitionSprintStatus,
  isValidSprintDateRange,
  normalizeSprintGoal,
  normalizeSprintName,
  SPRINT_STATUS,
  SPRINT_VALIDATION,
  type CompleteSprintResponse,
  type DeleteSprintResponse,
  type SprintStatus,
  type SprintSummary,
} from '@cadence/shared-types';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, Sprint } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CompleteSprintDto } from './dto/complete-sprint.dto';
import type { CreateSprintDto } from './dto/create-sprint.dto';
import type { ListSprintsQueryDto } from './dto/list-sprints-query.dto';
import type { UpdateSprintDto } from './dto/update-sprint.dto';
import { toSprintSummary } from './mappers/sprint.mapper';

const STATUS_SORT_ORDER: Record<SprintStatus, number> = {
  active: 0,
  planned: 1,
  completed: 2,
};

@Injectable()
export class SprintsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workspaceId: string, query: ListSprintsQueryDto): Promise<SprintSummary[]> {
    const sprints = await this.prisma.sprint.findMany({
      where: {
        workspaceId,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    const sorted = [...sprints].sort(
      (a, b) => STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status],
    );

    return sorted.map((sprint) => toSprintSummary(sprint));
  }

  async getById(workspaceId: string, sprintId: string): Promise<SprintSummary> {
    const sprint = await this.findWorkspaceSprintOrThrow(workspaceId, sprintId);
    return toSprintSummary(sprint);
  }

  async create(workspaceId: string, dto: CreateSprintDto): Promise<SprintSummary> {
    const startDate = dto.startDate ? new Date(dto.startDate) : null;
    const endDate = dto.endDate ? new Date(dto.endDate) : null;
    this.assertValidDateRange(startDate, endDate);

    const created = await this.prisma.sprint.create({
      data: {
        workspaceId,
        name: normalizeSprintName(dto.name),
        goal: normalizeSprintGoal(dto.goal),
        status: SPRINT_STATUS.PLANNED,
        startDate,
        endDate,
      },
    });

    return toSprintSummary(created);
  }

  async update(
    workspaceId: string,
    sprintId: string,
    dto: UpdateSprintDto,
  ): Promise<SprintSummary> {
    const existing = await this.findWorkspaceSprintOrThrow(workspaceId, sprintId);

    if (existing.status === SPRINT_STATUS.COMPLETED) {
      throw new BadRequestException('Completed sprints cannot be modified');
    }

    const nextStartDate =
      dto.startDate === undefined
        ? existing.startDate
        : dto.startDate
          ? new Date(dto.startDate)
          : null;
    const nextEndDate =
      dto.endDate === undefined ? existing.endDate : dto.endDate ? new Date(dto.endDate) : null;
    this.assertValidDateRange(nextStartDate, nextEndDate);

    const data: Prisma.SprintUpdateInput = {};
    if (dto.name !== undefined) {
      data.name = normalizeSprintName(dto.name);
    }
    if (dto.goal !== undefined) {
      data.goal = normalizeSprintGoal(dto.goal);
    }
    if (dto.startDate !== undefined) {
      data.startDate = nextStartDate;
    }
    if (dto.endDate !== undefined) {
      data.endDate = nextEndDate;
    }

    if (Object.keys(data).length === 0) {
      return toSprintSummary(existing);
    }

    const updated = await this.prisma.sprint.update({
      where: { id: existing.id },
      data,
    });

    return toSprintSummary(updated);
  }

  async remove(workspaceId: string, sprintId: string): Promise<DeleteSprintResponse> {
    const existing = await this.findWorkspaceSprintOrThrow(workspaceId, sprintId);

    if (existing.status === SPRINT_STATUS.ACTIVE) {
      throw new BadRequestException('Cannot delete an active sprint. Complete it first.');
    }

    await this.prisma.sprint.delete({
      where: { id: existing.id },
    });

    return { deleted: true };
  }

  async activate(workspaceId: string, sprintId: string): Promise<SprintSummary> {
    return this.prisma.$transaction(async (tx) => {
      const sprint = await tx.sprint.findFirst({
        where: { id: sprintId, workspaceId },
      });

      if (!sprint) {
        throw new NotFoundException('Sprint not found');
      }

      if (!canTransitionSprintStatus(sprint.status, SPRINT_STATUS.ACTIVE)) {
        throw new BadRequestException('Only planned sprints can be activated');
      }

      const existingActive = await tx.sprint.findFirst({
        where: {
          workspaceId,
          status: SPRINT_STATUS.ACTIVE,
          id: { not: sprint.id },
        },
        select: { id: true, name: true },
      });

      if (existingActive) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          message: `Sprint "${existingActive.name}" is already active in this workspace. Complete it first.`,
          details: [
            {
              field: 'status',
              message: `Sprint "${existingActive.name}" is already active in this workspace.`,
              code: 'activeSprintExists',
            },
          ],
        });
      }

      const updated = await tx.sprint.update({
        where: { id: sprint.id },
        data: {
          status: SPRINT_STATUS.ACTIVE,
          startDate: sprint.startDate ?? new Date(),
        },
      });

      return toSprintSummary(updated);
    });
  }

  async complete(
    workspaceId: string,
    sprintId: string,
    dto: CompleteSprintDto,
  ): Promise<CompleteSprintResponse> {
    return this.prisma.$transaction(async (tx) => {
      const sprint = await tx.sprint.findFirst({
        where: { id: sprintId, workspaceId },
      });

      if (!sprint) {
        throw new NotFoundException('Sprint not found');
      }

      if (!canTransitionSprintStatus(sprint.status, SPRINT_STATUS.COMPLETED)) {
        throw new BadRequestException('Only active sprints can be completed');
      }

      const targetSprintId = dto.targetSprintId ?? null;
      if (targetSprintId !== null) {
        if (targetSprintId === sprint.id) {
          throw new BadRequestException({
            statusCode: 400,
            error: 'Bad Request',
            message: 'Cannot roll over unfinished tasks into the sprint being completed',
            details: [
              {
                field: 'targetSprintId',
                message: 'Select a different planned sprint or move tasks to Backlog',
                code: 'invalidRolloverTarget',
              },
            ],
          });
        }

        const targetSprint = await tx.sprint.findFirst({
          where: { id: targetSprintId, workspaceId },
        });

        if (!targetSprint) {
          throw new NotFoundException('Target rollover sprint not found');
        }

        if (targetSprint.status !== SPRINT_STATUS.PLANNED) {
          throw new BadRequestException({
            statusCode: 400,
            error: 'Bad Request',
            message: 'Rollover target sprint must be in planned status',
            details: [
              {
                field: 'targetSprintId',
                message: 'Only planned sprints can receive rolled-over tasks',
                code: 'invalidRolloverTarget',
              },
            ],
          });
        }
      }

      // Step 29/30 will add the Task table and wire incomplete-task rollover updates here.
      const rolledOverTaskCount = 0;

      const completedAt = new Date();
      const updated = await tx.sprint.update({
        where: { id: sprint.id },
        data: {
          status: SPRINT_STATUS.COMPLETED,
          completedAt,
          endDate: sprint.endDate ?? completedAt,
        },
      });

      return {
        sprint: toSprintSummary(updated),
        rolledOverTaskCount,
        targetSprintId,
      };
    });
  }

  private async findWorkspaceSprintOrThrow(workspaceId: string, sprintId: string): Promise<Sprint> {
    const sprint = await this.prisma.sprint.findFirst({
      where: { id: sprintId, workspaceId },
    });

    if (!sprint) {
      throw new NotFoundException('Sprint not found');
    }

    return sprint;
  }

  private assertValidDateRange(startDate: Date | null, endDate: Date | null): void {
    if (!isValidSprintDateRange(startDate, endDate)) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: SPRINT_VALIDATION.dates.invalidRangeMessage,
        details: [
          {
            field: 'endDate',
            message: SPRINT_VALIDATION.dates.invalidRangeMessage,
            code: 'invalidDateRange',
          },
        ],
      });
    }
  }
}
