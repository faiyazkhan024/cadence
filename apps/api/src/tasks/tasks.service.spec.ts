import {
  TASK_ACTIVITY_ACTION,
  TASK_CATEGORY,
  TASK_FILTER_TOKENS,
  TASK_PRIORITY,
  TASK_STATUS,
  WORKSPACE_ROLE,
} from '@cadence/shared-types';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  const now = new Date('2026-12-30T09:30:00.000Z');

  let prismaMock: {
    task: {
      findMany: jest.Mock;
      count: jest.Mock;
      findFirst: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      aggregate: jest.Mock;
      groupBy: jest.Mock;
    };
    sprint: { findFirst: jest.Mock; findMany: jest.Mock };
    workspaceMember: { findUnique: jest.Mock };
    subtask: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    taskComment: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    taskActivity: {
      findMany: jest.Mock;
      create: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let service: TasksService;

  const sampleUser = {
    id: 'user-1',
    email: 'alice@cadence.dev',
    name: 'Alice Johnson',
    avatarUrl: null,
  };

  const makeTaskRecord = (
    overrides: Partial<{
      id: string;
      workspaceId: string;
      sprintId: string | null;
      assigneeId: string | null;
      reporterId: string | null;
      title: string;
      description: string | null;
      status: 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'completed' | 'cancelled';
      priority: 'low' | 'medium' | 'high' | 'critical';
      category: 'feature' | 'bug' | 'improvement' | 'chore' | 'docs';
      tags: string[];
      estimatedHours: number | null;
      actualHours: number | null;
      dueDate: Date | null;
      completedAt: Date | null;
      position: number;
      isArchived: boolean;
      deletedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
    }> = {},
  ) => ({
    id: 'task-1',
    workspaceId: 'ws-1',
    sprintId: null,
    assigneeId: 'user-1',
    reporterId: 'user-1',
    title: 'Implement Task API',
    description: 'CRUD endpoints',
    status: TASK_STATUS.TODO,
    priority: TASK_PRIORITY.HIGH,
    category: TASK_CATEGORY.FEATURE,
    tags: ['api'],
    estimatedHours: 4,
    actualHours: null,
    dueDate: null,
    completedAt: null,
    position: 0,
    isArchived: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    assignee: sampleUser,
    reporter: sampleUser,
    sprint: null,
    subtasks: [{ isCompleted: true }, { isCompleted: false }],
    _count: { comments: 2 },
    ...overrides,
  });

  beforeEach(() => {
    prismaMock = {
      task: {
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        aggregate: jest.fn(),
        groupBy: jest.fn(),
      },
      sprint: { findFirst: jest.fn(), findMany: jest.fn() },
      workspaceMember: { findUnique: jest.fn() },
      subtask: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      taskComment: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      taskActivity: {
        findMany: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };

    service = new TasksService(prismaMock as unknown as PrismaService);
  });

  it('lists paginated tasks with search, multi-filters, and sentinel tokens', async () => {
    prismaMock.task.findMany.mockResolvedValue([makeTaskRecord()]);
    prismaMock.task.count.mockResolvedValue(25);

    const result = await service.list('ws-1', {
      page: 2,
      limit: 10,
      search: 'Kanban',
      status: [TASK_STATUS.TODO, TASK_STATUS.IN_PROGRESS],
      priority: [TASK_PRIORITY.HIGH],
      category: [TASK_CATEGORY.FEATURE],
      tag: 'api',
      assigneeId: TASK_FILTER_TOKENS.UNASSIGNED_USER,
      sprintId: TASK_FILTER_TOKENS.BACKLOG_SPRINT,
      includeArchived: false,
      sortBy: 'dueDate',
      sortOrder: 'asc',
    });

    expect(result.meta).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
    expect(result.items[0]).toMatchObject({
      subtaskCount: 2,
      completedSubtaskCount: 1,
      commentCount: 2,
    });

    expect(prismaMock.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
        where: expect.objectContaining({
          workspaceId: 'ws-1',
          deletedAt: null,
          isArchived: false,
          assigneeId: null,
          sprintId: null,
          status: { in: ['todo', 'in_progress'] },
        }),
      }),
    );
  });

  it('validates sprint/assignee membership on create and logs initial activity', async () => {
    prismaMock.sprint.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.create('ws-1', 'user-1', {
        title: 'Bad Sprint',
        sprintId: 'sp-other',
      }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.workspaceMember.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.create('ws-1', 'user-1', {
        title: 'Bad Assignee',
        assigneeId: 'user-outsider',
      }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.task.findFirst.mockResolvedValueOnce({ position: 2 });
    prismaMock.task.create.mockResolvedValue(makeTaskRecord({ position: 3 }));

    const created = await service.create('ws-1', 'user-1', {
      title: '  New Task  ',
      tags: ['API', 'api'],
    });

    expect(created.position).toBe(3);
    expect(prismaMock.taskActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: TASK_ACTIVITY_ACTION.CREATED,
        actorId: 'user-1',
      }),
    });
  });

  it('updates task status, tracks completedAt, and records field activity diffs', async () => {
    prismaMock.task.findFirst.mockResolvedValue(
      makeTaskRecord({ status: TASK_STATUS.IN_PROGRESS, completedAt: null }),
    );
    prismaMock.task.update.mockResolvedValue(
      makeTaskRecord({ status: TASK_STATUS.COMPLETED, completedAt: now }),
    );

    const updated = await service.update('ws-1', 'user-1', 'task-1', {
      status: TASK_STATUS.COMPLETED,
      priority: TASK_PRIORITY.CRITICAL,
    });

    expect(updated.status).toBe('completed');
    expect(prismaMock.taskActivity.create).toHaveBeenCalledTimes(2);
    expect(prismaMock.taskActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: TASK_ACTIVITY_ACTION.STATUS_CHANGED,
        field: 'status',
        oldValue: 'in_progress',
        newValue: 'completed',
      }),
    });
  });

  it('archives, restores, and soft-deletes tasks while recording activity', async () => {
    prismaMock.task.findFirst.mockResolvedValueOnce(makeTaskRecord({ isArchived: false }));
    prismaMock.task.update.mockResolvedValueOnce(makeTaskRecord({ isArchived: true }));

    const archived = await service.archive('ws-1', 'user-1', 'task-1');
    expect(archived.task.isArchived).toBe(true);

    prismaMock.task.findFirst.mockResolvedValueOnce(makeTaskRecord({ isArchived: true }));
    prismaMock.task.update.mockResolvedValueOnce(makeTaskRecord({ isArchived: false }));

    const restored = await service.restore('ws-1', 'user-1', 'task-1');
    expect(restored.task.isArchived).toBe(false);

    prismaMock.task.findFirst.mockResolvedValueOnce(makeTaskRecord());
    prismaMock.task.update.mockResolvedValueOnce(makeTaskRecord({ deletedAt: now }));

    await expect(service.remove('ws-1', 'user-1', 'task-1')).resolves.toEqual({ deleted: true });

    prismaMock.task.findFirst.mockResolvedValueOnce(null);
    await expect(service.getById('ws-1', 'task-missing')).rejects.toThrow(NotFoundException);
  });

  it('adds, toggles, and deletes subtasks with activity logging', async () => {
    prismaMock.task.findFirst.mockResolvedValue(makeTaskRecord());
    prismaMock.subtask.findFirst.mockResolvedValueOnce({ position: 1 });
    prismaMock.subtask.create.mockResolvedValue({
      id: 'sub-1',
      taskId: 'task-1',
      title: 'Write tests',
      isCompleted: false,
      position: 2,
      createdAt: now,
      updatedAt: now,
    });

    const created = await service.addSubtask('ws-1', 'user-1', 'task-1', {
      title: '  Write tests  ',
    });
    expect(created.position).toBe(2);
    expect(prismaMock.taskActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: TASK_ACTIVITY_ACTION.SUBTASK_ADDED,
        newValue: 'Write tests',
      }),
    });

    prismaMock.subtask.findFirst.mockResolvedValueOnce({
      id: 'sub-1',
      taskId: 'task-1',
      title: 'Write tests',
      isCompleted: false,
      position: 2,
      createdAt: now,
      updatedAt: now,
    });
    prismaMock.subtask.update.mockResolvedValue({
      id: 'sub-1',
      taskId: 'task-1',
      title: 'Write tests',
      isCompleted: true,
      position: 2,
      createdAt: now,
      updatedAt: now,
    });

    const toggled = await service.updateSubtask('ws-1', 'user-1', 'task-1', 'sub-1', {
      isCompleted: true,
    });
    expect(toggled.isCompleted).toBe(true);
    expect(prismaMock.taskActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: TASK_ACTIVITY_ACTION.SUBTASK_COMPLETED,
      }),
    });

    prismaMock.subtask.findFirst.mockResolvedValueOnce({
      id: 'sub-1',
      taskId: 'task-1',
      title: 'Write tests',
      isCompleted: true,
      position: 2,
      createdAt: now,
      updatedAt: now,
    });
    prismaMock.subtask.delete.mockResolvedValue({ id: 'sub-1' });

    await expect(service.removeSubtask('ws-1', 'user-1', 'task-1', 'sub-1')).resolves.toEqual({
      deleted: true,
    });
    expect(prismaMock.taskActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: TASK_ACTIVITY_ACTION.SUBTASK_DELETED,
      }),
    });
  });

  it('enforces comment edit/delete permissions and lists task activities', async () => {
    prismaMock.task.findFirst.mockResolvedValue(makeTaskRecord());
    prismaMock.taskComment.create.mockResolvedValue({
      id: 'cmt-1',
      taskId: 'task-1',
      authorId: 'user-1',
      author: sampleUser,
      body: 'Ready for review',
      createdAt: now,
      updatedAt: now,
    });

    const added = await service.addComment('ws-1', 'user-1', 'task-1', {
      body: '  Ready for review  ',
    });
    expect(added.body).toBe('Ready for review');

    prismaMock.taskComment.findFirst.mockResolvedValueOnce({
      id: 'cmt-1',
      taskId: 'task-1',
      authorId: 'user-1',
      author: sampleUser,
      body: 'Ready for review',
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.updateComment('ws-1', 'user-2', 'task-1', 'cmt-1', { body: 'Hijack' }),
    ).rejects.toThrow(ForbiddenException);

    prismaMock.taskComment.findFirst.mockResolvedValueOnce({
      id: 'cmt-1',
      taskId: 'task-1',
      authorId: 'user-1',
      body: 'Ready for review',
    });
    await expect(
      service.removeComment('ws-1', 'user-2', WORKSPACE_ROLE.MEMBER, 'task-1', 'cmt-1'),
    ).rejects.toThrow(ForbiddenException);

    prismaMock.taskComment.findFirst.mockResolvedValueOnce({
      id: 'cmt-1',
      taskId: 'task-1',
      authorId: 'user-1',
      body: 'Ready for review',
    });
    prismaMock.taskComment.delete.mockResolvedValue({ id: 'cmt-1' });
    await expect(
      service.removeComment('ws-1', 'user-2', WORKSPACE_ROLE.ADMIN, 'task-1', 'cmt-1'),
    ).resolves.toEqual({ deleted: true });

    prismaMock.taskActivity.findMany.mockResolvedValue([
      {
        id: 'act-1',
        taskId: 'task-1',
        actorId: 'user-1',
        actor: sampleUser,
        action: TASK_ACTIVITY_ACTION.CREATED,
        field: null,
        oldValue: null,
        newValue: 'Implement Task API',
        metadata: null,
        createdAt: now,
      },
    ]);

    const activities = await service.listActivities('ws-1', 'task-1');
    expect(activities).toHaveLength(1);
    expect(activities[0].action).toBe('created');
  });

  it('moves a task across columns, compacts source positions, and logs status/sprint changes', async () => {
    const existing = makeTaskRecord({
      id: 'task-1',
      status: TASK_STATUS.TODO,
      position: 0,
      sprintId: null,
      completedAt: null,
    });
    prismaMock.task.findFirst.mockResolvedValue(existing);
    prismaMock.sprint.findFirst.mockResolvedValue({ id: 'sprint-1' });
    prismaMock.task.findMany
      .mockResolvedValueOnce([
        { id: 'task-2', position: 0 },
        { id: 'task-3', position: 1 },
      ])
      .mockResolvedValueOnce([{ id: 'task-4', position: 1 }]);

    prismaMock.task.update.mockImplementation(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: {
          status?: 'completed';
          position: number;
          completedAt?: Date | null;
          sprintId?: string | null;
        };
      }) => {
        if (where.id === 'task-1') {
          return makeTaskRecord({
            id: 'task-1',
            status: data.status ?? TASK_STATUS.COMPLETED,
            position: data.position,
            completedAt: data.completedAt ?? now,
            sprintId: data.sprintId ?? 'sprint-1',
          });
        }
        return { id: where.id, position: data.position };
      },
    );

    const moved = await service.moveTask('ws-1', 'user-1', 'task-1', {
      status: TASK_STATUS.COMPLETED,
      position: 1,
      sprintId: 'sprint-1',
    });

    expect(prismaMock.task.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'task-3' },
      data: { position: 2 },
    });
    expect(prismaMock.task.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'task-4' },
      data: { position: 0 },
    });
    expect(moved.task.status).toBe(TASK_STATUS.COMPLETED);
    expect(moved.task.position).toBe(1);
    expect(moved.task.completedAt).not.toBeNull();
    expect(moved.columnTasks).toEqual([
      { id: 'task-2', status: TASK_STATUS.COMPLETED, position: 0 },
      { id: 'task-1', status: TASK_STATUS.COMPLETED, position: 1 },
      { id: 'task-3', status: TASK_STATUS.COMPLETED, position: 2 },
    ]);
    expect(prismaMock.taskActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: TASK_ACTIVITY_ACTION.STATUS_CHANGED,
        oldValue: TASK_STATUS.TODO,
        newValue: TASK_STATUS.COMPLETED,
      }),
    });
    expect(prismaMock.taskActivity.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: TASK_ACTIVITY_ACTION.SPRINT_CHANGED,
        oldValue: null,
        newValue: 'sprint-1',
      }),
    });
  });

  it('reorders within a column, clamps out-of-range positions, and skips status logs', async () => {
    prismaMock.task.findFirst.mockResolvedValue(
      makeTaskRecord({ id: 'task-1', status: TASK_STATUS.TODO, position: 0 }),
    );
    prismaMock.task.findMany.mockResolvedValueOnce([
      { id: 'task-2', position: 1 },
      { id: 'task-3', position: 2 },
    ]);
    prismaMock.task.update.mockImplementation(
      async ({ where, data }: { where: { id: string }; data: { position: number } }) => {
        if (where.id === 'task-1') {
          return makeTaskRecord({
            id: 'task-1',
            status: TASK_STATUS.TODO,
            position: data.position,
          });
        }
        return { id: where.id, position: data.position };
      },
    );

    const moved = await service.moveTask('ws-1', 'user-1', 'task-1', {
      status: TASK_STATUS.TODO,
      position: 99,
    });

    expect(prismaMock.task.update).toHaveBeenCalledWith({
      where: { id: 'task-2' },
      data: { position: 0 },
    });
    expect(prismaMock.task.update).toHaveBeenCalledWith({
      where: { id: 'task-3' },
      data: { position: 1 },
    });
    expect(moved.task.position).toBe(2);
    expect(moved.columnTasks).toEqual([
      { id: 'task-2', status: TASK_STATUS.TODO, position: 0 },
      { id: 'task-3', status: TASK_STATUS.TODO, position: 1 },
      { id: 'task-1', status: TASK_STATUS.TODO, position: 2 },
    ]);
    expect(prismaMock.taskActivity.create).not.toHaveBeenCalled();
  });

  it('rejects Kanban moves targeting a sprint outside the workspace', async () => {
    prismaMock.task.findFirst.mockResolvedValue(makeTaskRecord());
    prismaMock.sprint.findFirst.mockResolvedValue(null);

    await expect(
      service.moveTask('ws-1', 'user-1', 'task-1', {
        status: TASK_STATUS.IN_PROGRESS,
        position: 0,
        sprintId: 'foreign-sprint',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('computes workspace analytics KPIs, breakdowns, velocity, and sprint burndown', async () => {
    const start = new Date(Date.now() - 2 * 86_400_000);
    const end = new Date(Date.now() + 2 * 86_400_000);
    const yesterday = new Date(Date.now() - 86_400_000);

    prismaMock.sprint.findFirst.mockResolvedValue({ id: 'sprint-active' });
    prismaMock.task.aggregate
      .mockResolvedValueOnce({
        _count: { _all: 4 },
        _sum: { estimatedHours: 20, actualHours: 11.5 },
      })
      .mockResolvedValueOnce({
        _count: { _all: 2 },
        _sum: { estimatedHours: 10, actualHours: 8.5 },
      });
    prismaMock.task.count.mockResolvedValue(1);
    prismaMock.task.groupBy
      .mockResolvedValueOnce([
        { status: TASK_STATUS.COMPLETED, _count: { _all: 2 } },
        { status: TASK_STATUS.IN_PROGRESS, _count: { _all: 1 } },
        { status: TASK_STATUS.TODO, _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { priority: TASK_PRIORITY.HIGH, _count: { _all: 3 } },
        { priority: TASK_PRIORITY.LOW, _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { category: TASK_CATEGORY.FEATURE, _count: { _all: 3 } },
        { category: TASK_CATEGORY.BUG, _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        {
          sprintId: 'sprint-active',
          status: TASK_STATUS.COMPLETED,
          _count: { _all: 2 },
          _sum: { estimatedHours: 10, actualHours: 8.5 },
        },
        {
          sprintId: 'sprint-active',
          status: TASK_STATUS.IN_PROGRESS,
          _count: { _all: 1 },
          _sum: { estimatedHours: 6, actualHours: 3 },
        },
      ]);

    prismaMock.sprint.findMany.mockResolvedValue([
      {
        id: 'sprint-active',
        workspaceId: 'ws-1',
        name: 'Sprint 20',
        goal: null,
        status: 'active',
        startDate: start,
        endDate: end,
        completedAt: null,
        createdAt: start,
        updatedAt: start,
      },
    ]);

    prismaMock.task.findMany.mockResolvedValue([
      {
        status: TASK_STATUS.COMPLETED,
        estimatedHours: 6,
        completedAt: yesterday,
        updatedAt: yesterday,
      },
      {
        status: TASK_STATUS.COMPLETED,
        estimatedHours: 4,
        completedAt: new Date(),
        updatedAt: new Date(),
      },
      {
        status: TASK_STATUS.IN_PROGRESS,
        estimatedHours: 6,
        completedAt: null,
        updatedAt: new Date(),
      },
    ]);

    const result = await service.getAnalytics('ws-1', {});

    expect(result.kpis).toEqual({
      totalTasks: 4,
      completedTasks: 2,
      inProgressTasks: 1,
      overdueTasks: 1,
      completionRate: 50,
      totalEstimatedHours: 20,
      totalActualHours: 11.5,
      completedEstimatedHours: 10,
      completedActualHours: 8.5,
    });
    expect(result.byStatus.find((item) => item.status === 'completed')?.count).toBe(2);
    expect(result.byStatus).toHaveLength(6);
    expect(result.byPriority.find((item) => item.priority === 'high')?.count).toBe(3);
    expect(result.byCategory.find((item) => item.category === 'bug')?.count).toBe(1);
    expect(result.sprintVelocity).toEqual([
      expect.objectContaining({
        sprintId: 'sprint-active',
        name: 'Sprint 20',
        totalTasks: 3,
        completedTasks: 2,
        estimatedHours: 16,
        actualHours: 11.5,
      }),
    ]);
    expect(result.burndown?.sprintId).toBe('sprint-active');
    expect(result.burndown?.points).toHaveLength(5);
    expect(result.burndown?.points[0].actualRemainingTasks).toBe(3);
    expect(result.burndown?.points[2].actualRemainingTasks).toBe(1);
    expect(result.burndown?.points[4].actualRemainingTasks).toBeNull();
    expect(result.burndown?.points[4].idealRemainingTasks).toBe(0);
  });

  it('returns null burndown for backlog analytics scope and rejects unknown sprintId', async () => {
    prismaMock.task.aggregate
      .mockResolvedValueOnce({
        _count: { _all: 1 },
        _sum: { estimatedHours: 3, actualHours: null },
      })
      .mockResolvedValueOnce({
        _count: { _all: 0 },
        _sum: { estimatedHours: null, actualHours: null },
      });
    prismaMock.task.count.mockResolvedValue(0);
    prismaMock.task.groupBy.mockResolvedValue([]);
    prismaMock.sprint.findMany.mockResolvedValue([]);

    const backlogResult = await service.getAnalytics('ws-1', {
      sprintId: TASK_FILTER_TOKENS.BACKLOG_SPRINT,
    });
    expect(backlogResult.scope.sprintId).toBe('backlog');
    expect(backlogResult.burndown).toBeNull();

    prismaMock.sprint.findFirst.mockResolvedValue(null);
    await expect(
      service.getAnalytics('ws-1', { sprintId: '99999999-9999-4999-8999-999999999999' }),
    ).rejects.toThrow(BadRequestException);
  });
});
