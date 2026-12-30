import { SPRINT_STATUS } from '@cadence/shared-types';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { SprintsService } from './sprints.service';

describe('SprintsService', () => {
  const now = new Date('2026-12-30T08:00:00.000Z');

  let prismaMock: {
    sprint: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    task: {
      findMany: jest.Mock;
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let service: SprintsService;

  const makeSprint = (
    overrides: Partial<{
      id: string;
      workspaceId: string;
      name: string;
      goal: string | null;
      status: 'planned' | 'active' | 'completed';
      startDate: Date | null;
      endDate: Date | null;
      completedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
    }> = {},
  ) => ({
    id: 'sp-1',
    workspaceId: 'ws-1',
    name: 'Sprint 14',
    goal: 'Checkout improvements',
    status: SPRINT_STATUS.PLANNED,
    startDate: new Date('2026-12-01T00:00:00.000Z'),
    endDate: new Date('2026-12-14T00:00:00.000Z'),
    completedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });

  beforeEach(() => {
    prismaMock = {
      sprint: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      task: {
        findMany: jest.fn(async () => []),
        updateMany: jest.fn(async () => ({ count: 0 })),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };

    service = new SprintsService(prismaMock as unknown as PrismaService);
  });

  it('lists sprints ordered as active, planned, then completed', async () => {
    prismaMock.sprint.findMany.mockResolvedValue([
      makeSprint({ id: 'sp-done', status: 'completed' }),
      makeSprint({ id: 'sp-planned', status: 'planned' }),
      makeSprint({ id: 'sp-active', status: 'active' }),
    ]);

    const result = await service.list('ws-1', {});

    expect(result.map((s) => s.id)).toEqual(['sp-active', 'sp-planned', 'sp-done']);
    expect(result[0]).toMatchObject({
      totalTasks: 0,
      completedTasks: 0,
      incompleteTasks: 0,
    });
  });

  it('creates a planned sprint and rejects endDate < startDate', async () => {
    prismaMock.sprint.create.mockResolvedValue(makeSprint({ name: 'Sprint 15', goal: null }));

    const created = await service.create('ws-1', {
      name: '  Sprint 15  ',
      goal: '   ',
      startDate: '2026-12-01T00:00:00.000Z',
      endDate: '2026-12-14T00:00:00.000Z',
    });

    expect(created.status).toBe('planned');
    expect(created.name).toBe('Sprint 15');
    expect(prismaMock.sprint.create).toHaveBeenCalledWith({
      data: {
        workspaceId: 'ws-1',
        name: 'Sprint 15',
        goal: null,
        status: SPRINT_STATUS.PLANNED,
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-14T00:00:00.000Z'),
      },
    });

    await expect(
      service.create('ws-1', {
        name: 'Bad Dates',
        startDate: '2026-12-14T00:00:00.000Z',
        endDate: '2026-12-01T00:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('updates planned/active sprints and blocks modifying completed sprints', async () => {
    prismaMock.sprint.findFirst.mockResolvedValueOnce(makeSprint({ status: 'completed' }));

    await expect(service.update('ws-1', 'sp-1', { name: 'Edited' })).rejects.toThrow(
      BadRequestException,
    );

    prismaMock.sprint.findFirst.mockResolvedValueOnce(makeSprint({ status: 'planned' }));
    await expect(
      service.update('ws-1', 'sp-1', { endDate: '2026-11-20T00:00:00.000Z' }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.sprint.findFirst.mockResolvedValueOnce(makeSprint({ status: 'planned' }));
    prismaMock.sprint.update.mockResolvedValue(makeSprint({ name: 'Sprint 14 Updated' }));

    const updated = await service.update('ws-1', 'sp-1', { name: 'Sprint 14 Updated' });
    expect(updated.name).toBe('Sprint 14 Updated');
  });

  it('prevents deleting an active sprint and deletes planned/completed sprints', async () => {
    prismaMock.sprint.findFirst.mockResolvedValueOnce(makeSprint({ status: 'active' }));
    await expect(service.remove('ws-1', 'sp-1')).rejects.toThrow(BadRequestException);

    prismaMock.sprint.findFirst.mockResolvedValueOnce(makeSprint({ status: 'planned' }));
    prismaMock.sprint.delete.mockResolvedValue(makeSprint());

    await expect(service.remove('ws-1', 'sp-1')).resolves.toEqual({ deleted: true });
  });

  it('activates a planned sprint and rejects if another sprint is already active', async () => {
    prismaMock.sprint.findFirst
      .mockResolvedValueOnce(makeSprint({ status: 'planned', startDate: null }))
      .mockResolvedValueOnce(
        makeSprint({ id: 'sp-existing', name: 'Sprint 13', status: 'active' }),
      );

    await expect(service.activate('ws-1', 'sp-1')).rejects.toThrow(ConflictException);

    prismaMock.sprint.findFirst
      .mockResolvedValueOnce(makeSprint({ status: 'planned', startDate: null }))
      .mockResolvedValueOnce(null);
    prismaMock.sprint.update.mockResolvedValue(makeSprint({ status: 'active', startDate: now }));

    const activated = await service.activate('ws-1', 'sp-1');
    expect(activated.status).toBe('active');
    expect(activated.startDate).toBe(now.toISOString());
  });

  it('completes an active sprint with backlog or planned sprint rollover validation', async () => {
    prismaMock.sprint.findFirst.mockResolvedValueOnce(makeSprint({ status: 'planned' }));
    await expect(service.complete('ws-1', 'sp-1', {})).rejects.toThrow(BadRequestException);

    prismaMock.sprint.findFirst.mockResolvedValueOnce(makeSprint({ status: 'active' }));
    await expect(service.complete('ws-1', 'sp-1', { targetSprintId: 'sp-1' })).rejects.toThrow(
      BadRequestException,
    );

    prismaMock.sprint.findFirst
      .mockResolvedValueOnce(makeSprint({ status: 'active' }))
      .mockResolvedValueOnce(null);
    await expect(
      service.complete('ws-1', 'sp-1', { targetSprintId: 'sp-missing' }),
    ).rejects.toThrow(NotFoundException);

    prismaMock.sprint.findFirst
      .mockResolvedValueOnce(makeSprint({ status: 'active' }))
      .mockResolvedValueOnce(makeSprint({ id: 'sp-done', status: 'completed' }));
    await expect(service.complete('ws-1', 'sp-1', { targetSprintId: 'sp-done' })).rejects.toThrow(
      BadRequestException,
    );

    prismaMock.sprint.findFirst
      .mockResolvedValueOnce(makeSprint({ status: 'active' }))
      .mockResolvedValueOnce(makeSprint({ id: 'sp-next', status: 'planned' }));
    prismaMock.sprint.update.mockResolvedValue(
      makeSprint({ status: 'completed', completedAt: now }),
    );

    const completedWithTarget = await service.complete('ws-1', 'sp-1', {
      targetSprintId: 'sp-next',
    });
    expect(completedWithTarget.sprint.status).toBe('completed');
    expect(completedWithTarget.targetSprintId).toBe('sp-next');
    expect(completedWithTarget.rolledOverTaskCount).toBe(0);
  });
});
