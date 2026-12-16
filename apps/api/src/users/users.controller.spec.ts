import { randomUUID } from 'node:crypto';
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

function projectSelect<T extends object>(record: T, select?: Record<string, boolean>): Partial<T> {
  if (!select) {
    return record;
  }
  const source = record as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled && key in source) {
      result[key] = source[key];
    }
  }
  return result as Partial<T>;
}

function createInMemoryPrismaMock() {
  const users = new Map<string, StoredUser>();
  const refreshTokens = new Map<string, StoredRefreshToken>();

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
    update: jest.fn(
      async ({
        where,
        data,
        select,
      }: {
        where: { id: string };
        data: { name?: string; avatarUrl?: string | null; passwordHash?: string };
        select?: Record<string, boolean>;
      }) => {
        const existing = users.get(where.id);
        if (!existing) {
          return null;
        }
        if (data.name !== undefined) existing.name = data.name;
        if (data.avatarUrl !== undefined) existing.avatarUrl = data.avatarUrl;
        if (data.passwordHash !== undefined) existing.passwordHash = data.passwordHash;
        existing.updatedAt = new Date();
        return projectSelect(existing, select);
      },
    ),
  };

  const refreshToken = {
    findUnique: jest.fn(
      async ({
        where,
        include,
      }: {
        where: { tokenHash: string };
        include?: { user?: boolean };
      }) => {
        for (const token of refreshTokens.values()) {
          if (token.tokenHash === where.tokenHash) {
            return include?.user ? { ...token, user: users.get(token.userId) ?? null } : token;
          }
        }
        return null;
      },
    ),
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
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: { id?: string; userId?: string; tokenHash?: string; revokedAt?: null };
        data: { revokedAt: Date };
      }) => {
        let count = 0;
        for (const token of refreshTokens.values()) {
          if (where.id && token.id !== where.id) continue;
          if (where.userId && token.userId !== where.userId) continue;
          if (where.tokenHash && token.tokenHash !== where.tokenHash) continue;
          if (where.revokedAt === null && token.revokedAt !== null) continue;
          token.revokedAt = data.revokedAt;
          count += 1;
        }
        return { count };
      },
    ),
  };

  const txClient = { user, refreshToken };

  return {
    isDatabaseConfigured: () => true,
    checkConnection: async () => true,
    onModuleInit: async () => undefined,
    onModuleDestroy: async () => undefined,
    user,
    refreshToken,
    $transaction: jest.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
    clear: () => {
      users.clear();
      refreshTokens.clear();
    },
  };
}

describe('UsersController & Auth Integration (/api/v1/users)', () => {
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

  it('rejects unauthenticated requests to /users/me endpoints with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .send({ name: 'New Name' })
      .expect(401);
    await request(app.getHttpServer())
      .patch('/api/v1/users/me/password')
      .send({ currentPassword: 'OldPassword1', newPassword: 'NewPassword2' })
      .expect(401);
  });

  it('supports profile fetch, name/avatar updates, avatar clearing, and password rotation flow', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'alice@cadence.dev',
        name: 'Alice Johnson',
        password: 'Password123',
      })
      .expect(201);

    const accessToken = registerRes.body.tokens.accessToken as string;
    const refreshToken = registerRes.body.tokens.refreshToken as string;

    // GET /users/me returns safe UserProfile
    const meRes = await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(meRes.body).toEqual({
      id: registerRes.body.user.id,
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      avatarUrl: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(meRes.body).not.toHaveProperty('passwordHash');

    // PATCH /users/me validates bad fields
    const invalidPatch = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'A', avatarUrl: 'javascript:alert(1)' })
      .expect(400);

    expect(invalidPatch.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'name' }),
        expect.objectContaining({ field: 'avatarUrl' }),
      ]),
    );

    // PATCH /users/me updates name and avatarUrl
    const updatedRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        name: '  Alice Chen  ',
        avatarUrl: 'https://cdn.example.com/alice.png',
      })
      .expect(200);

    expect(updatedRes.body.name).toBe('Alice Chen');
    expect(updatedRes.body.avatarUrl).toBe('https://cdn.example.com/alice.png');

    // PATCH /users/me clears avatarUrl with null or empty string
    const clearedRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ avatarUrl: null })
      .expect(200);

    expect(clearedRes.body.avatarUrl).toBeNull();

    // PATCH /users/me/password rejects wrong currentPassword with field detail (400, not 401)
    const wrongCurrentRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'WrongPassword1', newPassword: 'NewPassword456' })
      .expect(400);

    expect(wrongCurrentRes.body.details).toEqual([
      expect.objectContaining({ field: 'currentPassword', code: 'invalidCurrentPassword' }),
    ]);

    // PATCH /users/me/password rejects same password
    const samePassRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'Password123', newPassword: 'Password123' })
      .expect(400);

    expect(samePassRes.body.details).toEqual([
      expect.objectContaining({ field: 'newPassword', code: 'sameAsCurrentPassword' }),
    ]);

    // PATCH /users/me/password updates password and revokes active refresh tokens
    await request(app.getHttpServer())
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'Password123', newPassword: 'NewPassword456' })
      .expect(200)
      .expect({ passwordUpdated: true });

    // Existing refresh token is now revoked
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);

    // Old password no longer works, new password logs in
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'alice@cadence.dev', password: 'Password123' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'alice@cadence.dev', password: 'NewPassword456' })
      .expect(200);
  });

  it('registers /users/me endpoints in Swagger OpenAPI document', async () => {
    const docsRes = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    expect(docsRes.body.paths).toHaveProperty('/api/v1/users/me');
    expect(docsRes.body.paths['/api/v1/users/me']).toHaveProperty('get');
    expect(docsRes.body.paths['/api/v1/users/me']).toHaveProperty('patch');
    expect(docsRes.body.paths).toHaveProperty('/api/v1/users/me/password');
    expect(docsRes.body.paths['/api/v1/users/me/password']).toHaveProperty('patch');
  });
});
