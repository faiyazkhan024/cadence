import { WORKSPACE_ROLE } from '@cadence/shared-types';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { WorkspacesService } from './workspaces.service';

describe('WorkspacesService', () => {
  const now = new Date('2026-12-24T18:00:00.000Z');
  let prismaMock: {
    user: { findUnique: jest.Mock };
    workspace: {
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    workspaceMember: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      count: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let service: WorkspacesService;

  beforeEach(() => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
      },
      workspace: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      workspaceMember: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };

    service = new WorkspacesService(prismaMock as unknown as PrismaService);
  });

  it('creates a workspace with auto-generated slug and creator admin membership', async () => {
    prismaMock.workspace.findUnique.mockResolvedValue(null);
    prismaMock.workspace.create.mockResolvedValue({
      id: 'ws-1',
      name: 'Core Platform',
      slug: 'core-platform',
      description: 'Backend API',
      createdById: 'user-1',
      createdAt: now,
      updatedAt: now,
      _count: { members: 1 },
      members: [
        {
          id: 'mem-1',
          workspaceId: 'ws-1',
          userId: 'user-1',
          role: WORKSPACE_ROLE.ADMIN,
          createdAt: now,
          updatedAt: now,
          user: {
            id: 'user-1',
            email: 'alice@cadence.dev',
            name: 'Alice',
            avatarUrl: null,
          },
        },
      ],
    });

    const result = await service.create('user-1', {
      name: '  Core Platform  ',
      description: 'Backend API',
    });

    expect(result.slug).toBe('core-platform');
    expect(result.role).toBe('admin');
    expect(result.memberCount).toBe(1);
    expect(result.members).toHaveLength(1);
  });

  it('throws ConflictException when explicit workspace slug is already taken', async () => {
    prismaMock.workspace.findUnique.mockResolvedValue({ id: 'existing-ws' });

    await expect(service.create('user-1', { name: 'Core', slug: 'core-platform' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('throws NotFoundException when adding an unregistered user email and ConflictException for existing members', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    await expect(service.addMember('ws-1', { email: 'missing@cadence.dev' })).rejects.toThrow(
      NotFoundException,
    );

    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-2',
      email: 'bob@cadence.dev',
      name: 'Bob',
      avatarUrl: null,
    });
    prismaMock.workspaceMember.findUnique.mockResolvedValue({ id: 'mem-2' });

    await expect(service.addMember('ws-1', { email: 'bob@cadence.dev' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('prevents demoting or removing the last workspace admin', async () => {
    prismaMock.workspaceMember.findFirst.mockResolvedValue({
      id: 'mem-1',
      workspaceId: 'ws-1',
      userId: 'user-1',
      role: WORKSPACE_ROLE.ADMIN,
      createdAt: now,
      updatedAt: now,
      user: { id: 'user-1', email: 'alice@cadence.dev', name: 'Alice', avatarUrl: null },
    });
    prismaMock.workspaceMember.count.mockResolvedValue(1);

    await expect(
      service.updateMemberRole('ws-1', 'mem-1', { role: WORKSPACE_ROLE.MEMBER }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.removeMember('ws-1', 'mem-1', {
        id: 'mem-1',
        workspaceId: 'ws-1',
        userId: 'user-1',
        role: WORKSPACE_ROLE.ADMIN,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks non-admin members from removing other members while allowing self-leave', async () => {
    prismaMock.workspaceMember.findFirst.mockResolvedValue({
      id: 'mem-target',
      workspaceId: 'ws-1',
      userId: 'user-other',
      role: WORKSPACE_ROLE.MEMBER,
    });

    await expect(
      service.removeMember('ws-1', 'mem-target', {
        id: 'mem-actor',
        workspaceId: 'ws-1',
        userId: 'user-actor',
        role: WORKSPACE_ROLE.MEMBER,
      }),
    ).rejects.toThrow(ForbiddenException);

    prismaMock.workspaceMember.findFirst.mockResolvedValue({
      id: 'mem-actor',
      workspaceId: 'ws-1',
      userId: 'user-actor',
      role: WORKSPACE_ROLE.MEMBER,
    });
    prismaMock.workspaceMember.delete.mockResolvedValue({ id: 'mem-actor' });

    await expect(
      service.removeMember('ws-1', 'mem-actor', {
        id: 'mem-actor',
        workspaceId: 'ws-1',
        userId: 'user-actor',
        role: WORKSPACE_ROLE.MEMBER,
      }),
    ).resolves.toEqual({ removed: true });
  });

  it('maps P2025 on workspace delete to NotFoundException', async () => {
    prismaMock.workspace.delete.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Not found', {
        code: 'P2025',
        clientVersion: '6.19.3',
      }),
    );

    await expect(service.remove('ws-missing')).rejects.toThrow(NotFoundException);
  });
});
