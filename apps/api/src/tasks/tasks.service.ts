import {
  normalizeCommentBody,
  normalizeSubtaskTitle,
  normalizeTaskDescription,
  normalizeTaskTags,
  normalizeTaskTitle,
  SPRINT_STATUS,
  TASK_ACTIVITY_ACTION,
  TASK_CATEGORIES,
  TASK_FILTER_TOKENS,
  TASK_PRIORITIES,
  TASK_QUERY_DEFAULTS,
  TASK_STATUS,
  TASK_STATUSES,
  WORKSPACE_ROLE,
  type ArchiveTaskResponse,
  type BurndownPoint,
  type DeleteSubtaskResponse,
  type DeleteTaskCommentResponse,
  type DeleteTaskResponse,
  type MoveTaskResponse,
  type PaginatedTasksResponse,
  type SprintBurndown,
  type SprintVelocityItem,
  type Subtask as SharedSubtask,
  type TaskActivity as SharedTaskActivity,
  type TaskActivityAction,
  type TaskAnalyticsResponse,
  type TaskComment as SharedTaskComment,
  type TaskDetail,
  type TaskSortField,
  type TaskSummary,
  type WorkspaceRole,
} from '@cadence/shared-types';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, Sprint, Task } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateSubtaskDto } from './dto/create-subtask.dto';
import type { CreateTaskCommentDto } from './dto/create-task-comment.dto';
import type { CreateTaskDto } from './dto/create-task.dto';
import type { ListTasksQueryDto } from './dto/list-tasks-query.dto';
import type { MoveTaskDto } from './dto/move-task.dto';
import type { TaskAnalyticsQueryDto } from './dto/task-analytics-query.dto';
import type { UpdateSubtaskDto } from './dto/update-subtask.dto';
import type { UpdateTaskCommentDto } from './dto/update-task-comment.dto';
import type { UpdateTaskDto } from './dto/update-task.dto';
import {
  TASK_DETAIL_INCLUDE,
  TASK_SUMMARY_INCLUDE,
  toSubtask,
  toTaskActivity,
  toTaskComment,
  toTaskDetail,
  toTaskSummary,
  USER_SUMMARY_SELECT,
} from './mappers/task.mapper';

type TransactionClient = Prisma.TransactionClient;

function roundMetric(value: number): number {
  return Math.round(value * 100) / 100;
}

function toUtcDayStart(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0),
  );
}

function toUtcDayEnd(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
  );
}

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workspaceId: string, query: ListTasksQueryDto): Promise<PaginatedTasksResponse> {
    const page = query.page ?? TASK_QUERY_DEFAULTS.page;
    const limit = query.limit ?? TASK_QUERY_DEFAULTS.limit;
    const sortBy: TaskSortField = query.sortBy ?? TASK_QUERY_DEFAULTS.sortBy;
    const sortOrder = query.sortOrder ?? TASK_QUERY_DEFAULTS.sortOrder;

    const where: Prisma.TaskWhereInput = {
      workspaceId,
      deletedAt: null,
      ...(query.includeArchived ? {} : { isArchived: false }),
      ...(query.status?.length ? { status: { in: query.status } } : {}),
      ...(query.priority?.length ? { priority: { in: query.priority } } : {}),
      ...(query.category?.length ? { category: { in: query.category } } : {}),
      ...(query.tag ? { tags: { has: query.tag } } : {}),
    };

    if (query.assigneeId) {
      where.assigneeId =
        query.assigneeId === TASK_FILTER_TOKENS.UNASSIGNED_USER ? null : query.assigneeId;
    }

    if (query.sprintId) {
      where.sprintId = query.sprintId === TASK_FILTER_TOKENS.BACKLOG_SPRINT ? null : query.sprintId;
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { tags: { has: query.search.toLowerCase() } },
      ];
    }

    const orderBy: Prisma.TaskOrderByWithRelationInput[] =
      sortBy === 'position'
        ? [{ position: sortOrder }, { createdAt: 'asc' }]
        : [{ [sortBy]: sortOrder }, { createdAt: 'desc' }];

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: TASK_SUMMARY_INCLUDE,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      items: tasks.map(toTaskSummary),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async getAnalytics(
    workspaceId: string,
    query: TaskAnalyticsQueryDto,
  ): Promise<TaskAnalyticsResponse> {
    const includeArchived = Boolean(query.includeArchived);
    const requestedSprintId = query.sprintId ?? null;
    const isSpecificSprintUuid =
      requestedSprintId !== null && requestedSprintId !== TASK_FILTER_TOKENS.BACKLOG_SPRINT;

    if (isSpecificSprintUuid) {
      await this.assertValidSprint(this.prisma, workspaceId, requestedSprintId);
    }

    const baseWhere: Prisma.TaskWhereInput = {
      workspaceId,
      deletedAt: null,
      ...(includeArchived ? {} : { isArchived: false }),
      ...(requestedSprintId
        ? {
            sprintId:
              requestedSprintId === TASK_FILTER_TOKENS.BACKLOG_SPRINT ? null : requestedSprintId,
          }
        : {}),
    };

    const now = new Date();
    const sprintVelocityWhere: Prisma.TaskWhereInput = {
      workspaceId,
      deletedAt: null,
      ...(includeArchived ? {} : { isArchived: false }),
      sprintId: { not: null },
    };

    const [
      totalsAgg,
      completedAgg,
      overdueTasks,
      statusGroups,
      priorityGroups,
      categoryGroups,
      sprints,
      sprintGroups,
    ] = await Promise.all([
      this.prisma.task.aggregate({
        where: baseWhere,
        _count: { _all: true },
        _sum: { estimatedHours: true, actualHours: true },
      }),
      this.prisma.task.aggregate({
        where: { ...baseWhere, status: TASK_STATUS.COMPLETED },
        _count: { _all: true },
        _sum: { estimatedHours: true, actualHours: true },
      }),
      this.prisma.task.count({
        where: {
          ...baseWhere,
          status: { notIn: [TASK_STATUS.COMPLETED, TASK_STATUS.CANCELLED] },
          dueDate: { lt: now },
        },
      }),
      this.prisma.task.groupBy({
        by: ['status'],
        where: baseWhere,
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['priority'],
        where: baseWhere,
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['category'],
        where: baseWhere,
        _count: { _all: true },
      }),
      this.prisma.sprint.findMany({
        where: { workspaceId },
        orderBy: [{ startDate: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.task.groupBy({
        by: ['sprintId', 'status'],
        where: sprintVelocityWhere,
        _count: { _all: true },
        _sum: { estimatedHours: true, actualHours: true },
      }),
    ]);

    const statusCounts = new Map(statusGroups.map((row) => [row.status, row._count._all]));
    const priorityCounts = new Map(priorityGroups.map((row) => [row.priority, row._count._all]));
    const categoryCounts = new Map(categoryGroups.map((row) => [row.category, row._count._all]));

    const totalTasks = totalsAgg._count._all;
    const completedTasks = completedAgg._count._all;
    const inProgressTasks = statusCounts.get(TASK_STATUS.IN_PROGRESS) ?? 0;
    const completionRate =
      totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 1000) / 10;

    const velocityStats = new Map<
      string,
      { totalTasks: number; completedTasks: number; estimatedHours: number; actualHours: number }
    >();

    for (const row of sprintGroups) {
      if (!row.sprintId) continue;
      const entry = velocityStats.get(row.sprintId) ?? {
        totalTasks: 0,
        completedTasks: 0,
        estimatedHours: 0,
        actualHours: 0,
      };
      entry.totalTasks += row._count._all;
      if (row.status === TASK_STATUS.COMPLETED) {
        entry.completedTasks += row._count._all;
      }
      entry.estimatedHours += row._sum.estimatedHours ?? 0;
      entry.actualHours += row._sum.actualHours ?? 0;
      velocityStats.set(row.sprintId, entry);
    }

    const sprintVelocity: SprintVelocityItem[] = sprints.map((sprint) => {
      const stats = velocityStats.get(sprint.id);
      return {
        sprintId: sprint.id,
        name: sprint.name,
        status: sprint.status,
        startDate: sprint.startDate ? sprint.startDate.toISOString() : null,
        endDate: sprint.endDate ? sprint.endDate.toISOString() : null,
        completedAt: sprint.completedAt ? sprint.completedAt.toISOString() : null,
        totalTasks: stats?.totalTasks ?? 0,
        completedTasks: stats?.completedTasks ?? 0,
        estimatedHours: roundMetric(stats?.estimatedHours ?? 0),
        actualHours: roundMetric(stats?.actualHours ?? 0),
      };
    });

    const burndownSprint = this.selectBurndownSprint(
      sprints,
      requestedSprintId,
      isSpecificSprintUuid,
    );
    const burndown = burndownSprint
      ? await this.buildSprintBurndown(burndownSprint, includeArchived, now)
      : null;

    return {
      scope: {
        workspaceId,
        sprintId: requestedSprintId,
        includeArchived,
      },
      kpis: {
        totalTasks,
        completedTasks,
        inProgressTasks,
        overdueTasks,
        completionRate,
        totalEstimatedHours: roundMetric(totalsAgg._sum.estimatedHours ?? 0),
        totalActualHours: roundMetric(totalsAgg._sum.actualHours ?? 0),
        completedEstimatedHours: roundMetric(completedAgg._sum.estimatedHours ?? 0),
        completedActualHours: roundMetric(completedAgg._sum.actualHours ?? 0),
      },
      byStatus: TASK_STATUSES.map((status) => ({
        status,
        count: statusCounts.get(status) ?? 0,
      })),
      byPriority: TASK_PRIORITIES.map((priority) => ({
        priority,
        count: priorityCounts.get(priority) ?? 0,
      })),
      byCategory: TASK_CATEGORIES.map((category) => ({
        category,
        count: categoryCounts.get(category) ?? 0,
      })),
      sprintVelocity,
      burndown,
    };
  }

  async getById(workspaceId: string, taskId: string): Promise<TaskDetail> {
    const task = await this.prisma.task.findFirst({
      where: {
        id: taskId,
        workspaceId,
        deletedAt: null,
      },
      include: TASK_DETAIL_INCLUDE,
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return toTaskDetail(task);
  }

  async create(workspaceId: string, reporterId: string, dto: CreateTaskDto): Promise<TaskSummary> {
    return this.prisma.$transaction(async (tx) => {
      const sprintId = dto.sprintId ?? null;
      const assigneeId = dto.assigneeId ?? null;

      await this.assertValidSprint(tx, workspaceId, sprintId);
      await this.assertValidAssignee(tx, workspaceId, assigneeId);

      const status = dto.status ?? TASK_STATUS.BACKLOG;
      let position = dto.position;
      if (position === undefined) {
        const lastTask = await tx.task.findFirst({
          where: {
            workspaceId,
            status,
            deletedAt: null,
          },
          orderBy: { position: 'desc' },
          select: { position: true },
        });
        position = lastTask ? lastTask.position + 1 : 0;
      }

      const created = await tx.task.create({
        data: {
          workspaceId,
          sprintId,
          assigneeId,
          reporterId,
          title: normalizeTaskTitle(dto.title),
          description: normalizeTaskDescription(dto.description),
          status,
          priority: dto.priority,
          category: dto.category,
          tags: normalizeTaskTags(dto.tags),
          estimatedHours: dto.estimatedHours ?? null,
          actualHours: dto.actualHours ?? null,
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
          completedAt: status === TASK_STATUS.COMPLETED ? new Date() : null,
          position,
        },
        include: TASK_SUMMARY_INCLUDE,
      });

      await this.logActivity(tx, created.id, reporterId, {
        action: TASK_ACTIVITY_ACTION.CREATED,
        newValue: created.title,
      });

      return toTaskSummary(created);
    });
  }

  async update(
    workspaceId: string,
    actorId: string,
    taskId: string,
    dto: UpdateTaskDto,
  ): Promise<TaskSummary> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      if (dto.sprintId !== undefined && dto.sprintId !== existing.sprintId) {
        await this.assertValidSprint(tx, workspaceId, dto.sprintId);
      }

      if (dto.assigneeId !== undefined && dto.assigneeId !== existing.assigneeId) {
        await this.assertValidAssignee(tx, workspaceId, dto.assigneeId);
      }

      const data: Prisma.TaskUncheckedUpdateInput = {};
      const activities: Array<{
        action: TaskActivityAction;
        field?: string;
        oldValue?: string | null;
        newValue?: string | null;
      }> = [];

      if (dto.title !== undefined) {
        const nextTitle = normalizeTaskTitle(dto.title);
        if (nextTitle !== existing.title) {
          data.title = nextTitle;
          activities.push({
            action: TASK_ACTIVITY_ACTION.UPDATED,
            field: 'title',
            oldValue: existing.title,
            newValue: nextTitle,
          });
        }
      }

      if (dto.description !== undefined) {
        const nextDesc = normalizeTaskDescription(dto.description);
        if (nextDesc !== existing.description) {
          data.description = nextDesc;
          activities.push({
            action: TASK_ACTIVITY_ACTION.UPDATED,
            field: 'description',
          });
        }
      }

      if (dto.status !== undefined && dto.status !== existing.status) {
        data.status = dto.status;
        if (dto.status === TASK_STATUS.COMPLETED) {
          data.completedAt = existing.completedAt ?? new Date();
        } else if (existing.status === TASK_STATUS.COMPLETED) {
          data.completedAt = null;
        }
        activities.push({
          action: TASK_ACTIVITY_ACTION.STATUS_CHANGED,
          field: 'status',
          oldValue: existing.status,
          newValue: dto.status,
        });
      }

      if (dto.priority !== undefined && dto.priority !== existing.priority) {
        data.priority = dto.priority;
        activities.push({
          action: TASK_ACTIVITY_ACTION.PRIORITY_CHANGED,
          field: 'priority',
          oldValue: existing.priority,
          newValue: dto.priority,
        });
      }

      if (dto.category !== undefined && dto.category !== existing.category) {
        data.category = dto.category;
        activities.push({
          action: TASK_ACTIVITY_ACTION.UPDATED,
          field: 'category',
          oldValue: existing.category,
          newValue: dto.category,
        });
      }

      if (dto.tags !== undefined) {
        const nextTags = normalizeTaskTags(dto.tags);
        if (JSON.stringify(nextTags) !== JSON.stringify(existing.tags)) {
          data.tags = nextTags;
          activities.push({
            action: TASK_ACTIVITY_ACTION.UPDATED,
            field: 'tags',
            oldValue: existing.tags.join(', ') || null,
            newValue: nextTags.join(', ') || null,
          });
        }
      }

      if (dto.sprintId !== undefined && dto.sprintId !== existing.sprintId) {
        data.sprintId = dto.sprintId;
        activities.push({
          action: TASK_ACTIVITY_ACTION.SPRINT_CHANGED,
          field: 'sprintId',
          oldValue: existing.sprintId,
          newValue: dto.sprintId,
        });
      }

      if (dto.assigneeId !== undefined && dto.assigneeId !== existing.assigneeId) {
        data.assigneeId = dto.assigneeId;
        activities.push({
          action: TASK_ACTIVITY_ACTION.ASSIGNEE_CHANGED,
          field: 'assigneeId',
          oldValue: existing.assigneeId,
          newValue: dto.assigneeId,
        });
      }

      if (dto.estimatedHours !== undefined && dto.estimatedHours !== existing.estimatedHours) {
        data.estimatedHours = dto.estimatedHours;
        activities.push({
          action: TASK_ACTIVITY_ACTION.UPDATED,
          field: 'estimatedHours',
          oldValue: existing.estimatedHours?.toString() ?? null,
          newValue: dto.estimatedHours?.toString() ?? null,
        });
      }

      if (dto.actualHours !== undefined && dto.actualHours !== existing.actualHours) {
        data.actualHours = dto.actualHours;
        activities.push({
          action: TASK_ACTIVITY_ACTION.UPDATED,
          field: 'actualHours',
          oldValue: existing.actualHours?.toString() ?? null,
          newValue: dto.actualHours?.toString() ?? null,
        });
      }

      if (dto.dueDate !== undefined) {
        const nextDueDate = dto.dueDate ? new Date(dto.dueDate) : null;
        if ((nextDueDate?.toISOString() ?? null) !== (existing.dueDate?.toISOString() ?? null)) {
          data.dueDate = nextDueDate;
          activities.push({
            action: TASK_ACTIVITY_ACTION.UPDATED,
            field: 'dueDate',
            oldValue: existing.dueDate?.toISOString() ?? null,
            newValue: nextDueDate?.toISOString() ?? null,
          });
        }
      }

      if (dto.position !== undefined && dto.position !== existing.position) {
        data.position = dto.position;
      }

      if (Object.keys(data).length === 0) {
        const unchanged = await tx.task.findUniqueOrThrow({
          where: { id: existing.id },
          include: TASK_SUMMARY_INCLUDE,
        });
        return toTaskSummary(unchanged);
      }

      const updated = await tx.task.update({
        where: { id: existing.id },
        data,
        include: TASK_SUMMARY_INCLUDE,
      });

      for (const entry of activities) {
        await this.logActivity(tx, updated.id, actorId, entry);
      }

      return toTaskSummary(updated);
    });
  }

  async moveTask(
    workspaceId: string,
    actorId: string,
    taskId: string,
    dto: MoveTaskDto,
  ): Promise<MoveTaskResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      const statusChanged = dto.status !== existing.status;
      const sprintChanged = dto.sprintId !== undefined && dto.sprintId !== existing.sprintId;

      if (sprintChanged) {
        await this.assertValidSprint(tx, workspaceId, dto.sprintId ?? null);
      }

      const targetSiblings = await this.findColumnSiblings(
        tx,
        workspaceId,
        dto.status,
        existing.id,
      );
      const siblingById = new Map(targetSiblings.map((item) => [item.id, item]));
      const clampedIndex = Math.max(0, Math.min(dto.position, targetSiblings.length));

      const orderedTargetIds = targetSiblings.map((item) => item.id);
      orderedTargetIds.splice(clampedIndex, 0, existing.id);

      const targetUpdates = orderedTargetIds.flatMap((id, idx) => {
        if (id === existing.id) return [];
        const sibling = siblingById.get(id);
        if (!sibling || sibling.position === idx) return [];
        return [{ id, position: idx }];
      });
      await this.resequenceColumnTasks(tx, targetUpdates);

      if (statusChanged) {
        const sourceSiblings = await this.findColumnSiblings(
          tx,
          workspaceId,
          existing.status,
          existing.id,
        );
        const sourceUpdates = sourceSiblings.flatMap((sibling, idx) =>
          sibling.position === idx ? [] : [{ id: sibling.id, position: idx }],
        );
        await this.resequenceColumnTasks(tx, sourceUpdates);
      }

      const nextCompletedAt =
        dto.status === TASK_STATUS.COMPLETED
          ? (existing.completedAt ?? new Date())
          : existing.status === TASK_STATUS.COMPLETED
            ? null
            : existing.completedAt;

      const needsTaskUpdate = statusChanged || clampedIndex !== existing.position || sprintChanged;

      const updatedTask = needsTaskUpdate
        ? await tx.task.update({
            where: { id: existing.id },
            data: {
              status: dto.status,
              position: clampedIndex,
              completedAt: nextCompletedAt,
              ...(sprintChanged ? { sprintId: dto.sprintId ?? null } : {}),
            },
            include: TASK_SUMMARY_INCLUDE,
          })
        : await tx.task.findUniqueOrThrow({
            where: { id: existing.id },
            include: TASK_SUMMARY_INCLUDE,
          });

      if (statusChanged) {
        await this.logActivity(tx, existing.id, actorId, {
          action: TASK_ACTIVITY_ACTION.STATUS_CHANGED,
          field: 'status',
          oldValue: existing.status,
          newValue: dto.status,
        });
      }

      if (sprintChanged) {
        await this.logActivity(tx, existing.id, actorId, {
          action: TASK_ACTIVITY_ACTION.SPRINT_CHANGED,
          field: 'sprintId',
          oldValue: existing.sprintId,
          newValue: dto.sprintId ?? null,
        });
      }

      return {
        task: toTaskSummary(updatedTask),
        columnTasks: orderedTargetIds.map((id, position) => ({
          id,
          status: dto.status,
          position,
        })),
      };
    });
  }

  async archive(
    workspaceId: string,
    actorId: string,
    taskId: string,
  ): Promise<ArchiveTaskResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      if (existing.isArchived) {
        const unchanged = await tx.task.findUniqueOrThrow({
          where: { id: existing.id },
          include: TASK_SUMMARY_INCLUDE,
        });
        return { task: toTaskSummary(unchanged) };
      }

      const updated = await tx.task.update({
        where: { id: existing.id },
        data: { isArchived: true },
        include: TASK_SUMMARY_INCLUDE,
      });

      await this.logActivity(tx, updated.id, actorId, {
        action: TASK_ACTIVITY_ACTION.ARCHIVED,
        field: 'isArchived',
        oldValue: 'false',
        newValue: 'true',
      });

      return { task: toTaskSummary(updated) };
    });
  }

  async restore(
    workspaceId: string,
    actorId: string,
    taskId: string,
  ): Promise<ArchiveTaskResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      if (!existing.isArchived) {
        const unchanged = await tx.task.findUniqueOrThrow({
          where: { id: existing.id },
          include: TASK_SUMMARY_INCLUDE,
        });
        return { task: toTaskSummary(unchanged) };
      }

      const updated = await tx.task.update({
        where: { id: existing.id },
        data: { isArchived: false },
        include: TASK_SUMMARY_INCLUDE,
      });

      await this.logActivity(tx, updated.id, actorId, {
        action: TASK_ACTIVITY_ACTION.RESTORED,
        field: 'isArchived',
        oldValue: 'true',
        newValue: 'false',
      });

      return { task: toTaskSummary(updated) };
    });
  }

  async remove(workspaceId: string, actorId: string, taskId: string): Promise<DeleteTaskResponse> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      await tx.task.update({
        where: { id: existing.id },
        data: { deletedAt: new Date() },
      });

      await this.logActivity(tx, existing.id, actorId, {
        action: TASK_ACTIVITY_ACTION.DELETED,
        oldValue: existing.title,
      });

      return { deleted: true };
    });
  }

  async addSubtask(
    workspaceId: string,
    actorId: string,
    taskId: string,
    dto: CreateSubtaskDto,
  ): Promise<SharedSubtask> {
    return this.prisma.$transaction(async (tx) => {
      await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      let position = dto.position;
      if (position === undefined) {
        const lastSubtask = await tx.subtask.findFirst({
          where: { taskId },
          orderBy: { position: 'desc' },
          select: { position: true },
        });
        position = lastSubtask ? lastSubtask.position + 1 : 0;
      }

      const created = await tx.subtask.create({
        data: {
          taskId,
          title: normalizeSubtaskTitle(dto.title),
          position,
        },
      });

      await this.logActivity(tx, taskId, actorId, {
        action: TASK_ACTIVITY_ACTION.SUBTASK_ADDED,
        field: 'subtask',
        newValue: created.title,
      });

      return toSubtask(created);
    });
  }

  async updateSubtask(
    workspaceId: string,
    actorId: string,
    taskId: string,
    subtaskId: string,
    dto: UpdateSubtaskDto,
  ): Promise<SharedSubtask> {
    return this.prisma.$transaction(async (tx) => {
      await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      const existing = await tx.subtask.findFirst({
        where: { id: subtaskId, taskId },
      });

      if (!existing) {
        throw new NotFoundException('Subtask not found');
      }

      const data: Prisma.SubtaskUpdateInput = {};
      if (dto.title !== undefined) {
        const nextTitle = normalizeSubtaskTitle(dto.title);
        if (nextTitle !== existing.title) {
          data.title = nextTitle;
        }
      }
      if (dto.isCompleted !== undefined && dto.isCompleted !== existing.isCompleted) {
        data.isCompleted = dto.isCompleted;
      }
      if (dto.position !== undefined && dto.position !== existing.position) {
        data.position = dto.position;
      }

      if (Object.keys(data).length === 0) {
        return toSubtask(existing);
      }

      const updated = await tx.subtask.update({
        where: { id: existing.id },
        data,
      });

      if (dto.isCompleted !== undefined && dto.isCompleted !== existing.isCompleted) {
        await this.logActivity(tx, taskId, actorId, {
          action: dto.isCompleted
            ? TASK_ACTIVITY_ACTION.SUBTASK_COMPLETED
            : TASK_ACTIVITY_ACTION.SUBTASK_REOPENED,
          field: 'subtask',
          oldValue: String(existing.isCompleted),
          newValue: updated.title,
        });
      } else if (data.title !== undefined) {
        await this.logActivity(tx, taskId, actorId, {
          action: TASK_ACTIVITY_ACTION.UPDATED,
          field: 'subtask',
          oldValue: existing.title,
          newValue: updated.title,
        });
      }

      return toSubtask(updated);
    });
  }

  async removeSubtask(
    workspaceId: string,
    actorId: string,
    taskId: string,
    subtaskId: string,
  ): Promise<DeleteSubtaskResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      const existing = await tx.subtask.findFirst({
        where: { id: subtaskId, taskId },
      });

      if (!existing) {
        throw new NotFoundException('Subtask not found');
      }

      await tx.subtask.delete({
        where: { id: existing.id },
      });

      await this.logActivity(tx, taskId, actorId, {
        action: TASK_ACTIVITY_ACTION.SUBTASK_DELETED,
        field: 'subtask',
        oldValue: existing.title,
      });

      return { deleted: true };
    });
  }

  async addComment(
    workspaceId: string,
    authorId: string,
    taskId: string,
    dto: CreateTaskCommentDto,
  ): Promise<SharedTaskComment> {
    return this.prisma.$transaction(async (tx) => {
      await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      const created = await tx.taskComment.create({
        data: {
          taskId,
          authorId,
          body: normalizeCommentBody(dto.body),
        },
        include: {
          author: { select: USER_SUMMARY_SELECT },
        },
      });

      await this.logActivity(tx, taskId, authorId, {
        action: TASK_ACTIVITY_ACTION.COMMENT_ADDED,
        field: 'comment',
        newValue: created.body.slice(0, 140),
      });

      return toTaskComment(created);
    });
  }

  async updateComment(
    workspaceId: string,
    actorId: string,
    taskId: string,
    commentId: string,
    dto: UpdateTaskCommentDto,
  ): Promise<SharedTaskComment> {
    return this.prisma.$transaction(async (tx) => {
      await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      const existing = await tx.taskComment.findFirst({
        where: { id: commentId, taskId },
        include: {
          author: { select: USER_SUMMARY_SELECT },
        },
      });

      if (!existing) {
        throw new NotFoundException('Comment not found');
      }

      if (existing.authorId !== actorId) {
        throw new ForbiddenException('You can only edit your own comments');
      }

      const nextBody = normalizeCommentBody(dto.body);
      if (nextBody === existing.body) {
        return toTaskComment(existing);
      }

      const updated = await tx.taskComment.update({
        where: { id: existing.id },
        data: { body: nextBody },
        include: {
          author: { select: USER_SUMMARY_SELECT },
        },
      });

      await this.logActivity(tx, taskId, actorId, {
        action: TASK_ACTIVITY_ACTION.COMMENT_UPDATED,
        field: 'comment',
        oldValue: existing.body.slice(0, 140),
        newValue: updated.body.slice(0, 140),
      });

      return toTaskComment(updated);
    });
  }

  async removeComment(
    workspaceId: string,
    actorId: string,
    actorRole: WorkspaceRole,
    taskId: string,
    commentId: string,
  ): Promise<DeleteTaskCommentResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.findActiveWorkspaceTaskOrThrow(tx, workspaceId, taskId);

      const existing = await tx.taskComment.findFirst({
        where: { id: commentId, taskId },
      });

      if (!existing) {
        throw new NotFoundException('Comment not found');
      }

      if (existing.authorId !== actorId && actorRole !== WORKSPACE_ROLE.ADMIN) {
        throw new ForbiddenException(
          'Only comment authors or workspace admins can delete comments',
        );
      }

      await tx.taskComment.delete({
        where: { id: existing.id },
      });

      await this.logActivity(tx, taskId, actorId, {
        action: TASK_ACTIVITY_ACTION.COMMENT_DELETED,
        field: 'comment',
        oldValue: existing.body.slice(0, 140),
      });

      return { deleted: true };
    });
  }

  async listActivities(workspaceId: string, taskId: string): Promise<SharedTaskActivity[]> {
    await this.findActiveWorkspaceTaskOrThrow(this.prisma, workspaceId, taskId);

    const activities = await this.prisma.taskActivity.findMany({
      where: { taskId },
      include: {
        actor: { select: USER_SUMMARY_SELECT },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return activities.map(toTaskActivity);
  }

  private async findActiveWorkspaceTaskOrThrow(
    tx: PrismaService | TransactionClient,
    workspaceId: string,
    taskId: string,
  ): Promise<Task> {
    const task = await tx.task.findFirst({
      where: {
        id: taskId,
        workspaceId,
        deletedAt: null,
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  private async assertValidSprint(
    tx: PrismaService | TransactionClient,
    workspaceId: string,
    sprintId: string | null,
  ): Promise<void> {
    if (!sprintId) return;

    const sprint = await tx.sprint.findFirst({
      where: { id: sprintId, workspaceId },
      select: { id: true },
    });

    if (!sprint) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Sprint does not belong to this workspace',
        details: [
          {
            field: 'sprintId',
            message: 'Selected sprint was not found in this workspace',
            code: 'invalidSprint',
          },
        ],
      });
    }
  }

  private async assertValidAssignee(
    tx: TransactionClient,
    workspaceId: string,
    assigneeId: string | null,
  ): Promise<void> {
    if (!assigneeId) return;

    const membership = await tx.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: assigneeId,
        },
      },
      select: { id: true },
    });

    if (!membership) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Assignee must be a member of this workspace',
        details: [
          {
            field: 'assigneeId',
            message: 'Assignee must be a member of this workspace',
            code: 'invalidAssignee',
          },
        ],
      });
    }
  }

  private async findColumnSiblings(
    tx: TransactionClient,
    workspaceId: string,
    status: Task['status'],
    excludeTaskId: string,
  ): Promise<Array<{ id: string; position: number }>> {
    return tx.task.findMany({
      where: {
        workspaceId,
        status,
        deletedAt: null,
        isArchived: false,
        id: { not: excludeTaskId },
      },
      orderBy: [{ position: 'asc' }, { updatedAt: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, position: true },
    });
  }

  private async resequenceColumnTasks(
    tx: TransactionClient,
    updates: Array<{ id: string; position: number }>,
  ): Promise<void> {
    for (const update of updates) {
      await tx.task.update({
        where: { id: update.id },
        data: { position: update.position },
      });
    }
  }

  private selectBurndownSprint(
    sprints: readonly Sprint[],
    requestedSprintId: string | null,
    isSpecificSprintUuid: boolean,
  ): Sprint | null {
    if (requestedSprintId === TASK_FILTER_TOKENS.BACKLOG_SPRINT) {
      return null;
    }

    if (isSpecificSprintUuid && requestedSprintId) {
      const matched = sprints.find((s) => s.id === requestedSprintId) ?? null;
      return matched && matched.startDate && matched.endDate ? matched : null;
    }

    const withDates = sprints.filter((s) => s.startDate && s.endDate);
    return (
      withDates.find((s) => s.status === SPRINT_STATUS.ACTIVE) ??
      [...withDates].reverse().find((s) => s.status === SPRINT_STATUS.COMPLETED) ??
      [...withDates].reverse()[0] ??
      null
    );
  }

  private async buildSprintBurndown(
    sprint: Sprint,
    includeArchived: boolean,
    now: Date,
  ): Promise<SprintBurndown | null> {
    if (!sprint.startDate || !sprint.endDate) {
      return null;
    }

    const sprintTasks = await this.prisma.task.findMany({
      where: {
        workspaceId: sprint.workspaceId,
        sprintId: sprint.id,
        deletedAt: null,
        status: { not: TASK_STATUS.CANCELLED },
        ...(includeArchived ? {} : { isArchived: false }),
      },
      select: {
        status: true,
        estimatedHours: true,
        completedAt: true,
        updatedAt: true,
      },
    });

    const totalTasks = sprintTasks.length;
    const totalEstimatedHours = roundMetric(
      sprintTasks.reduce((sum, task) => sum + (task.estimatedHours ?? 0), 0),
    );

    const startDay = toUtcDayStart(sprint.startDate);
    const endDay = toUtcDayStart(sprint.endDate);
    if (endDay < startDay) {
      return null;
    }

    const msPerDay = 86_400_000;
    const rawDays = Math.floor((endDay.getTime() - startDay.getTime()) / msPerDay) + 1;
    const totalDays = Math.min(rawDays, 120);
    const todayEndMs = toUtcDayEnd(now).getTime();

    const points: BurndownPoint[] = [];
    for (let dayIndex = 0; dayIndex < totalDays; dayIndex += 1) {
      const dayStart = new Date(startDay.getTime() + dayIndex * msPerDay);
      const dayEndMs = toUtcDayEnd(dayStart).getTime();
      const dateLabel = dayStart.toISOString().slice(0, 10);

      const fractionRemaining = totalDays <= 1 ? 1 : Math.max(0, 1 - dayIndex / (totalDays - 1));
      const idealRemainingTasks = roundMetric(totalTasks * fractionRemaining);
      const idealRemainingHours = roundMetric(totalEstimatedHours * fractionRemaining);

      if (dayStart.getTime() > todayEndMs) {
        points.push({
          date: dateLabel,
          idealRemainingTasks,
          actualRemainingTasks: null,
          idealRemainingHours,
          actualRemainingHours: null,
        });
        continue;
      }

      let actualRemainingTasks = 0;
      let actualRemainingHours = 0;

      for (const task of sprintTasks) {
        const completedAt =
          task.status === TASK_STATUS.COMPLETED ? (task.completedAt ?? task.updatedAt) : null;
        const stillOpenAtEndOfDay = !completedAt || completedAt.getTime() > dayEndMs;
        if (stillOpenAtEndOfDay) {
          actualRemainingTasks += 1;
          actualRemainingHours += task.estimatedHours ?? 0;
        }
      }

      points.push({
        date: dateLabel,
        idealRemainingTasks,
        actualRemainingTasks,
        idealRemainingHours,
        actualRemainingHours: roundMetric(actualRemainingHours),
      });
    }

    return {
      sprintId: sprint.id,
      sprintName: sprint.name,
      sprintStatus: sprint.status,
      startDate: sprint.startDate.toISOString(),
      endDate: sprint.endDate.toISOString(),
      totalTasks,
      totalEstimatedHours,
      points,
    };
  }

  private async logActivity(
    tx: TransactionClient,
    taskId: string,
    actorId: string,
    entry: {
      action: TaskActivityAction;
      field?: string;
      oldValue?: string | null;
      newValue?: string | null;
      metadata?: Prisma.InputJsonValue;
    },
  ): Promise<void> {
    await tx.taskActivity.create({
      data: {
        taskId,
        actorId,
        action: entry.action,
        field: entry.field ?? null,
        oldValue: entry.oldValue ?? null,
        newValue: entry.newValue ?? null,
        metadata: entry.metadata ?? undefined,
      },
    });
  }
}
