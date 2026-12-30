import { randomUUID } from 'node:crypto';
import type { SprintStatus, WorkspaceRole } from '@cadence/shared-types';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../app.setup';
import { PrismaService } from '../prisma/prisma.service';

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

interface StoredWorkspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredSprint {
  id: string;
  workspaceId: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  startDate: Date | null;
  endDate: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function projectSelect<T extends object>(record: T, select?: Record<string, unknown>): Partial<T> {
  if (!select) return record;
  const source = record as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled === true && key in source) {
      result[key] = source[key];
    }
  }
  return result as Partial<T>;
}

function createInMemoryPrismaMock() {
  const users = new Map<string, StoredUser>();
  const refreshTokens = new Map<string, StoredRefreshToken>();
  const workspaces = new Map<string, StoredWorkspace>();
  const members = new Map<string, StoredMember>();
  const sprints = new Map<string, StoredSprint>();

  const user = {
    findUnique: jest.fn(
      async ({
        where,
        select,
      }: {
        where: { id?: string; email?: string };
        select?: Record<string, boolean>;
      }) => {
        let found: StoredUser | null = null;
        if (where.id) found = users.get(where.id) ?? null;
        else if (where.email) {
          for (const entry of users.values()) {
            if (entry.email === where.email) {
              found = entry;
              break;
            }
          }
        }
        return found ? projectSelect(found, select) : null;
      },
    ),
    create: jest.fn(
      async ({
        data,
      }: {
        data: { email: string; name: string; passwordHash: string; avatarUrl?: string | null };
      }) => {
        const now = new Date();
        const created: StoredUser = {
          id: randomUUID(),
          email: data.email,
          name: data.name,
          passwordHash: data.passwordHash,
          avatarUrl: data.avatarUrl ?? null,
          createdAt: now,
          updatedAt: now,
        };
        users.set(created.id, created);
        return created;
      },
    ),
  };

  const refreshToken = {
    create: jest.fn(
      async ({ data }: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
        const created: StoredRefreshToken = {
          id: randomUUID(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          revokedAt: null,
          createdAt: new Date(),
        };
        refreshTokens.set(created.id, created);
        return created;
      },
    ),
  };

  const workspace = {
    findUnique: jest.fn(
      async ({
        where,
        select,
      }: {
        where: { id?: string; slug?: string };
        select?: Record<string, unknown>;
      }) => {
        let found: StoredWorkspace | null = null;
        if (where.id) found = workspaces.get(where.id) ?? null;
        else if (where.slug) {
          for (const ws of workspaces.values()) {
            if (ws.slug === where.slug) {
              found = ws;
              break;
            }
          }
        }
        if (!found) return null;
        if (select?.members && typeof select.members === 'object') {
          const memberFilter = (select.members as { where?: { userId?: string } }).where;
          const matchedMembers = Array.from(members.values()).filter(
            (m) =>
              m.workspaceId === found!.id &&
              (!memberFilter?.userId || m.userId === memberFilter.userId),
          );
          return { id: found.id, members: matchedMembers };
        }
        return select ? projectSelect(found, select) : found;
      },
    ),
    create: jest.fn(
      async ({
        data,
      }: {
        data: {
          name: string;
          slug: string;
          description: string | null;
          createdById: string;
          members?: { create: { userId: string; role: WorkspaceRole } };
        };
      }) => {
        const now = new Date();
        const created: StoredWorkspace = {
          id: randomUUID(),
          name: data.name,
          slug: data.slug,
          description: data.description,
          createdById: data.createdById,
          createdAt: now,
          updatedAt: now,
        };
        workspaces.set(created.id, created);

        const createdMembers: Array<StoredMember & { user: Record<string, unknown> }> = [];
        if (data.members?.create) {
          const mem: StoredMember = {
            id: randomUUID(),
            workspaceId: created.id,
            userId: data.members.create.userId,
            role: data.members.create.role,
            createdAt: now,
            updatedAt: now,
          };
          members.set(mem.id, mem);
          const foundUser = users.get(mem.userId)!;
          createdMembers.push({
            ...mem,
            user: {
              id: foundUser.id,
              email: foundUser.email,
              name: foundUser.name,
              avatarUrl: foundUser.avatarUrl,
            },
          });
        }
        return {
          ...created,
          members: createdMembers,
          _count: { members: createdMembers.length },
        };
      },
    ),
  };

  const workspaceMember = {
    findMany: jest.fn(async () => []),
  };

  const sprint = {
    findMany: jest.fn(
      async ({ where }: { where: { workspaceId: string; status?: SprintStatus } }) =>
        Array.from(sprints.values())
          .filter(
            (item) =>
              item.workspaceId === where.workspaceId &&
              (!where.status || item.status === where.status),
          )
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    ),
    findFirst: jest.fn(
      async ({
        where,
      }: {
        where: {
          id?: string | { not: string };
          workspaceId: string;
          status?: SprintStatus;
        };
      }) => {
        for (const item of sprints.values()) {
          if (item.workspaceId !== where.workspaceId) continue;
          if (typeof where.id === 'string' && item.id !== where.id) continue;
          if (typeof where.id === 'object' && item.id === where.id.not) continue;
          if (where.status && item.status !== where.status) continue;
          return item;
        }
        return null;
      },
    ),
    create: jest.fn(
      async ({
        data,
      }: {
        data: {
          workspaceId: string;
          name: string;
          goal: string | null;
          status: SprintStatus;
          startDate: Date | null;
          endDate: Date | null;
        };
      }) => {
        const now = new Date();
        const created: StoredSprint = {
          id: randomUUID(),
          workspaceId: data.workspaceId,
          name: data.name,
          goal: data.goal,
          status: data.status,
          startDate: data.startDate,
          endDate: data.endDate,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        sprints.set(created.id, created);
        return created;
      },
    ),
    update: jest.fn(
      async ({ where, data }: { where: { id: string }; data: Partial<StoredSprint> }) => {
        const existing = sprints.get(where.id)!;
        const updated: StoredSprint = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        sprints.set(updated.id, updated);
        return updated;
      },
    ),
    delete: jest.fn(async ({ where }: { where: { id: string } }) => {
      const existing = sprints.get(where.id)!;
      sprints.delete(where.id);
      return existing;
    }),
  };

  const task = {
    findMany: jest.fn(async () => []),
    updateMany: jest.fn(async () => ({ count: 0 })),
  };

  const txClient = { user, refreshToken, workspace, workspaceMember, sprint, task };

  return {
    $queryRaw: jest.fn(async () => [{ '?column?': 1 }]),
    onModuleInit: async () => undefined,
    onModuleDestroy: async () => undefined,
    user,
    refreshToken,
    workspace,
    workspaceMember,
    sprint,
    task,
    $transaction: jest.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
    clear: () => {
      users.clear();
      refreshTokens.clear();
      workspaces.clear();
      members.clear();
      sprints.clear();
    },
  };
}

describe('SprintsController (/api/v1/workspaces/:workspaceId/sprints)', () => {
  let app: INestApplication;
  const prismaMock = createInMemoryPrismaMock();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(() => {
    prismaMock.clear();
    jest.clearAllMocks();
  });

  async function registerAndCreateWorkspace(email: string, name: string) {
    const authRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, name, password: 'Password123' })
      .expect(201);

    const token = authRes.body.tokens.accessToken as string;

    const wsRes = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `${name} Workspace` })
      .expect(201);

    return {
      token,
      workspaceId: wsRes.body.id as string,
    };
  }

  it('enforces authentication and workspace membership across sprint routes', async () => {
    const owner = await registerAndCreateWorkspace('alice@cadence.dev', 'Alice');
    const outsider = await registerAndCreateWorkspace('bob@cadence.dev', 'Bob');

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${owner.workspaceId}/sprints`)
      .expect(401);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${owner.workspaceId}/sprints`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${randomUUID()}/sprints`)
      .set('Authorization', `Bearer ${owner.token}`)
      .expect(404);
  });

  it('supports sprint CRUD, single-active-sprint enforcement, completion rollover, and deletion rules', async () => {
    const { token, workspaceId } = await registerAndCreateWorkspace('alice@cadence.dev', 'Alice');

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Bad Sprint',
        startDate: '2026-12-14T00:00:00.000Z',
        endDate: '2026-12-01T00:00:00.000Z',
      })
      .expect(400);

    const sprint1Res = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Sprint 14',
        goal: 'Payments API',
        startDate: '2026-12-01T00:00:00.000Z',
        endDate: '2026-12-14T00:00:00.000Z',
      })
      .expect(201);

    const sprint1Id = sprint1Res.body.id as string;
    expect(sprint1Res.body.status).toBe('planned');

    const sprint2Res = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Sprint 15' })
      .expect(201);
    const sprint2Id = sprint2Res.body.id as string;

    const updatedRes = await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/sprints/${sprint1Id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Sprint 14 — Payments' })
      .expect(200);
    expect(updatedRes.body.name).toBe('Sprint 14 — Payments');

    const activatedRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints/${sprint1Id}/activate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(activatedRes.body.status).toBe('active');

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints/${sprint2Id}/activate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(409);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/sprints/${sprint1Id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(400);

    const listRes = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/sprints`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(listRes.body.map((s: { id: string }) => s.id)).toEqual([sprint1Id, sprint2Id]);

    const plannedListRes = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/sprints?status=planned`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(plannedListRes.body.map((s: { id: string }) => s.id)).toEqual([sprint2Id]);

    const completedRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints/${sprint1Id}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({ targetSprintId: sprint2Id })
      .expect(200);

    expect(completedRes.body.sprint.status).toBe('completed');
    expect(completedRes.body.targetSprintId).toBe(sprint2Id);
    expect(completedRes.body.rolledOverTaskCount).toBe(0);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/sprints/${sprint1Id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Cannot Edit' })
      .expect(400);

    const activated2Res = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints/${sprint2Id}/activate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(activated2Res.body.status).toBe('active');

    const completedToBacklog = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints/${sprint2Id}/complete`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(200);
    expect(completedToBacklog.body.targetSprintId).toBeNull();

    const deletedRes = await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/sprints/${sprint2Id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(deletedRes.body).toEqual({ deleted: true });
  });
});
