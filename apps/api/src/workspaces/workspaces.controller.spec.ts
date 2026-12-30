import { randomUUID } from 'node:crypto';
import type { WorkspaceRole } from '@cadence/shared-types';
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

function projectSelect<T extends object>(record: T, select?: Record<string, unknown>): Partial<T> {
  if (!select) {
    return record;
  }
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

  const formatMember = (member: StoredMember, includeUser?: boolean) => {
    if (!includeUser) {
      return member;
    }
    const foundUser = users.get(member.userId)!;
    return {
      ...member,
      user: {
        id: foundUser.id,
        email: foundUser.email,
        name: foundUser.name,
        avatarUrl: foundUser.avatarUrl,
      },
    };
  };

  const formatWorkspace = (
    ws: StoredWorkspace,
    include?: {
      members?: { include?: { user?: unknown } };
      _count?: { select?: { members?: boolean } };
    },
  ) => {
    const wsMembers = Array.from(members.values()).filter((m) => m.workspaceId === ws.id);
    return {
      ...ws,
      ...(include?.members
        ? {
            members: wsMembers
              .sort((a, b) => a.role.localeCompare(b.role))
              .map((m) => formatMember(m, Boolean(include.members?.include?.user))),
          }
        : {}),
      ...(include?._count ? { _count: { members: wsMembers.length } } : {}),
    };
  };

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
        if (where.id) {
          found = users.get(where.id) ?? null;
        } else if (where.email) {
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
        include,
      }: {
        where: { id?: string; slug?: string };
        select?: Record<string, unknown>;
        include?: {
          members?: { include?: { user?: unknown } };
          _count?: { select?: { members?: boolean } };
        };
      }) => {
        let found: StoredWorkspace | null = null;
        if (where.id) {
          found = workspaces.get(where.id) ?? null;
        } else if (where.slug) {
          for (const ws of workspaces.values()) {
            if (ws.slug === where.slug) {
              found = ws;
              break;
            }
          }
        }
        if (!found) {
          return null;
        }
        if (select?.members && typeof select.members === 'object') {
          const memberFilter = (select.members as { where?: { userId?: string } }).where;
          const matchedMembers = Array.from(members.values()).filter(
            (m) =>
              m.workspaceId === found!.id &&
              (!memberFilter?.userId || m.userId === memberFilter.userId),
          );
          return { id: found.id, members: matchedMembers };
        }
        if (select) {
          return projectSelect(found, select);
        }
        return formatWorkspace(found, include);
      },
    ),
    create: jest.fn(
      async ({
        data,
        include,
      }: {
        data: {
          name: string;
          slug: string;
          description: string | null;
          createdById: string;
          members?: { create: { userId: string; role: WorkspaceRole } };
        };
        include?: {
          members?: { include?: { user?: unknown } };
          _count?: { select?: { members?: boolean } };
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
        if (data.members?.create) {
          const m: StoredMember = {
            id: randomUUID(),
            workspaceId: created.id,
            userId: data.members.create.userId,
            role: data.members.create.role,
            createdAt: now,
            updatedAt: now,
          };
          members.set(m.id, m);
        }
        return formatWorkspace(created, include);
      },
    ),
    update: jest.fn(
      async ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: { name?: string; slug?: string; description?: string | null };
        include?: {
          members?: { include?: { user?: unknown } };
          _count?: { select?: { members?: boolean } };
        };
      }) => {
        const existing = workspaces.get(where.id)!;
        if (data.name !== undefined) existing.name = data.name;
        if (data.slug !== undefined) existing.slug = data.slug;
        if (data.description !== undefined) existing.description = data.description;
        existing.updatedAt = new Date();
        return formatWorkspace(existing, include);
      },
    ),
    delete: jest.fn(async ({ where }: { where: { id: string } }) => {
      const existing = workspaces.get(where.id)!;
      workspaces.delete(where.id);
      for (const [id, m] of members.entries()) {
        if (m.workspaceId === where.id) {
          members.delete(id);
        }
      }
      return existing;
    }),
  };

  const workspaceMember = {
    findMany: jest.fn(
      async ({
        where,
        include,
      }: {
        where: { userId?: string; workspaceId?: string };
        include?: {
          workspace?: { include?: { _count?: { select?: { members?: boolean } } } };
          user?: unknown;
        };
      }) => {
        const filtered = Array.from(members.values()).filter((m) => {
          if (where.userId && m.userId !== where.userId) return false;
          if (where.workspaceId && m.workspaceId !== where.workspaceId) return false;
          return true;
        });

        return filtered.map((m) => {
          const result: Record<string, unknown> = { ...m };
          if (include?.workspace) {
            const ws = workspaces.get(m.workspaceId)!;
            result.workspace = formatWorkspace(ws, include.workspace.include);
          }
          if (include?.user) {
            Object.assign(result, formatMember(m, true));
          }
          return result;
        });
      },
    ),
    findUnique: jest.fn(
      async ({
        where,
      }: {
        where: { workspaceId_userId: { workspaceId: string; userId: string } };
      }) => {
        const { workspaceId, userId } = where.workspaceId_userId;
        for (const m of members.values()) {
          if (m.workspaceId === workspaceId && m.userId === userId) {
            return m;
          }
        }
        return null;
      },
    ),
    findFirst: jest.fn(
      async ({
        where,
        include,
      }: {
        where: { id: string; workspaceId: string };
        include?: { user?: unknown };
      }) => {
        const m = members.get(where.id);
        if (!m || m.workspaceId !== where.workspaceId) {
          return null;
        }
        return formatMember(m, Boolean(include?.user));
      },
    ),
    create: jest.fn(
      async ({
        data,
        include,
      }: {
        data: { workspaceId: string; userId: string; role: WorkspaceRole };
        include?: { user?: unknown };
      }) => {
        const now = new Date();
        const created: StoredMember = {
          id: randomUUID(),
          workspaceId: data.workspaceId,
          userId: data.userId,
          role: data.role,
          createdAt: now,
          updatedAt: now,
        };
        members.set(created.id, created);
        return formatMember(created, Boolean(include?.user));
      },
    ),
    update: jest.fn(
      async ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: { role: WorkspaceRole };
        include?: { user?: unknown };
      }) => {
        const existing = members.get(where.id)!;
        existing.role = data.role;
        existing.updatedAt = new Date();
        return formatMember(existing, Boolean(include?.user));
      },
    ),
    delete: jest.fn(async ({ where }: { where: { id: string } }) => {
      const existing = members.get(where.id)!;
      members.delete(where.id);
      return existing;
    }),
    count: jest.fn(async ({ where }: { where: { workspaceId: string; role?: WorkspaceRole } }) => {
      return Array.from(members.values()).filter(
        (m) => m.workspaceId === where.workspaceId && (!where.role || m.role === where.role),
      ).length;
    }),
  };

  const txClient = { user, refreshToken, workspace, workspaceMember };

  return {
    isDatabaseConfigured: () => true,
    checkConnection: async () => true,
    onModuleInit: async () => undefined,
    onModuleDestroy: async () => undefined,
    user,
    refreshToken,
    workspace,
    workspaceMember,
    $transaction: jest.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
    clear: () => {
      users.clear();
      refreshTokens.clear();
      workspaces.clear();
      members.clear();
    },
  };
}

describe('WorkspacesController & Role Guards (/api/v1/workspaces)', () => {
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

  async function registerUser(email: string, name: string) {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, name, password: 'Password123' })
      .expect(201);
    return {
      user: res.body.user as { id: string; email: string; name: string },
      accessToken: res.body.tokens.accessToken as string,
    };
  }

  it('rejects unauthenticated requests to /workspaces with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/workspaces').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .send({ name: 'Platform' })
      .expect(401);
  });

  it('supports workspace CRUD, member management, role enforcement, and last-admin protection', async () => {
    const alice = await registerUser('alice@cadence.dev', 'Alice Admin');
    const bob = await registerUser('bob@cadence.dev', 'Bob Member');
    const charlie = await registerUser('charlie@cadence.dev', 'Charlie Outsider');

    // Alice creates a workspace -> automatically gets admin role and unique slug
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ name: 'Core Platform', description: 'API & Web team' })
      .expect(201);

    const workspaceId = createRes.body.id as string;
    expect(createRes.body.slug).toBe('core-platform');
    expect(createRes.body.role).toBe('admin');
    expect(createRes.body.memberCount).toBe(1);
    const aliceMemberId = createRes.body.members[0].id as string;

    // Duplicate explicit slug returns 409 with field-level slug detail
    const slugConflict = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ name: 'Another Team', slug: 'core-platform' })
      .expect(409);

    expect(slugConflict.body.details).toEqual([
      expect.objectContaining({ field: 'slug', code: 'uniqueSlug' }),
    ]);

    // Non-member Charlie is blocked with 403
    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', `Bearer ${charlie.accessToken}`)
      .expect(403);

    // Invalid UUID param returns 400
    await request(app.getHttpServer())
      .get('/api/v1/workspaces/not-a-uuid')
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .expect(400);

    // Missing workspace returns 404
    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${randomUUID()}`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .expect(404);

    // Adding non-existent email returns 404 with field detail
    const missingUserRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ email: 'nobody@cadence.dev' })
      .expect(404);
    expect(missingUserRes.body.details).toEqual([
      expect.objectContaining({ field: 'email', code: 'userNotFound' }),
    ]);

    // Alice invites Bob as member
    const addBobRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ email: 'bob@cadence.dev', role: 'member' })
      .expect(201);

    const bobMemberId = addBobRes.body.id as string;
    expect(addBobRes.body.role).toBe('member');
    expect(addBobRes.body.user.email).toBe('bob@cadence.dev');

    // Duplicate invite returns 409 with email field detail
    const dupMemberRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ email: 'bob@cadence.dev' })
      .expect(409);
    expect(dupMemberRes.body.details).toEqual([
      expect.objectContaining({ field: 'email', code: 'alreadyMember' }),
    ]);

    // Bob can list workspaces and read workspace details & members
    const bobListRes = await request(app.getHttpServer())
      .get('/api/v1/workspaces')
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .expect(200);
    expect(bobListRes.body).toHaveLength(1);
    expect(bobListRes.body[0].role).toBe('member');
    expect(bobListRes.body[0].memberCount).toBe(2);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .expect(200);

    // Member Bob cannot update workspace, invite, update roles, remove Alice, or delete workspace
    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ name: 'Hacked' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ email: 'charlie@cadence.dev' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/members/${aliceMemberId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ role: 'member' })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/members/${aliceMemberId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .expect(403);

    // Alice cannot demote or remove herself while she is the only admin
    const demoteSelf = await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/members/${aliceMemberId}`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ role: 'member' })
      .expect(400);
    expect(demoteSelf.body.details).toEqual([
      expect.objectContaining({ field: 'role', code: 'lastAdmin' }),
    ]);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/members/${aliceMemberId}`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .expect(400);

    // Alice promotes Bob to admin -> now Alice CAN demote herself
    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/members/${bobMemberId}`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .send({ role: 'admin' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/members/${aliceMemberId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ role: 'member' })
      .expect(200);

    // Alice (now member) can leave workspace on her own
    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/members/${aliceMemberId}`)
      .set('Authorization', `Bearer ${alice.accessToken}`)
      .expect(200)
      .expect({ removed: true });

    // Bob (now admin) updates and deletes workspace
    const updatedWs = await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .send({ name: 'Platform Core v2', description: null })
      .expect(200);
    expect(updatedWs.body.name).toBe('Platform Core v2');
    expect(updatedWs.body.description).toBeNull();

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .expect(200)
      .expect({ deleted: true });

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', `Bearer ${bob.accessToken}`)
      .expect(404);
  });

  it('registers workspace endpoints in Swagger OpenAPI document', async () => {
    const docsRes = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    expect(docsRes.body.paths).toHaveProperty('/api/v1/workspaces');
    expect(docsRes.body.paths).toHaveProperty('/api/v1/workspaces/{workspaceId}');
    expect(docsRes.body.paths).toHaveProperty('/api/v1/workspaces/{workspaceId}/members');
    expect(docsRes.body.paths).toHaveProperty(
      '/api/v1/workspaces/{workspaceId}/members/{memberId}',
    );
  });
});
