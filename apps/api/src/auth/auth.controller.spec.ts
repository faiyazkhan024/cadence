import { randomUUID } from 'node:crypto';
import type { AuthenticatedUser } from '@cadence/shared-types';
import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../app.setup';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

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

@Controller('auth-guard-probe')
@UseGuards(JwtAuthGuard)
class GuardProbeController {
  @Get('protected')
  getProtected(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }

  @Public()
  @Get('public')
  getPublic(): { ok: boolean } {
    return { ok: true };
  }
}

function createInMemoryPrismaMock() {
  const users = new Map<string, StoredUser>();
  const refreshTokens = new Map<string, StoredRefreshToken>();

  const user = {
    findUnique: jest.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
      if (where.id) {
        return users.get(where.id) ?? null;
      }
      if (where.email) {
        for (const entry of users.values()) {
          if (entry.email === where.email) {
            return entry;
          }
        }
      }
      return null;
    }),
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

describe('AuthController & JwtAuthGuard (/api/v1/auth)', () => {
  let app: INestApplication;
  const prismaMock = createInMemoryPrismaMock();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [GuardProbeController],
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

  it('completes register -> login -> refresh rotation -> reuse rejection -> logout flow', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: '  Alice@Cadence.DEV ',
        name: '  Alice Johnson  ',
        password: 'Password123',
      })
      .expect(201);

    expect(registerRes.body.user).toEqual({
      id: expect.any(String),
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      avatarUrl: null,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    expect(registerRes.body.tokens).toEqual({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      tokenType: 'Bearer',
      expiresIn: expect.any(Number),
    });

    // Duplicate registration returns 409 with email field detail
    const conflictRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'alice@cadence.dev',
        name: 'Alice Two',
        password: 'Password123',
      })
      .expect(409);

    expect(conflictRes.body.details).toEqual([
      expect.objectContaining({ field: 'email', code: 'uniqueEmail' }),
    ]);

    // Login succeeds with valid credentials
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({
        email: 'alice@cadence.dev',
        password: 'Password123',
      })
      .expect(200);

    const firstRefreshToken = loginRes.body.tokens.refreshToken as string;

    // Refresh rotates token pair
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken })
      .expect(200);

    const rotatedRefreshToken = refreshRes.body.refreshToken as string;
    expect(rotatedRefreshToken).not.toBe(firstRefreshToken);

    // Reusing old refresh token returns 401 and revokes active tokens
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefreshToken })
      .expect(401);

    // Newly rotated token is now also revoked due to reuse detection
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotatedRefreshToken })
      .expect(401);

    // Fresh login + logout revokes session
    const secondLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'alice@cadence.dev', password: 'Password123' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .send({ refreshToken: secondLogin.body.tokens.refreshToken })
      .expect(200)
      .expect({ loggedOut: true });

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: secondLogin.body.tokens.refreshToken })
      .expect(401);
  });

  it('returns field-level ApiErrorResponse on invalid registration DTO', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'not-an-email',
        name: 'A',
        password: 'weak',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'email' }),
        expect.objectContaining({ field: 'name' }),
        expect.objectContaining({ field: 'password' }),
      ]),
    );
  });

  it('enforces JwtAuthGuard on protected routes and respects @Public() metadata', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth-guard-probe/public').expect(200);

    await request(app.getHttpServer()).get('/api/v1/auth-guard-probe/protected').expect(401);

    const registerRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'guard@cadence.dev',
        name: 'Guard User',
        password: 'Password123',
      })
      .expect(201);

    // Refresh token must not be accepted as a Bearer access token
    await request(app.getHttpServer())
      .get('/api/v1/auth-guard-probe/protected')
      .set('Authorization', `Bearer ${registerRes.body.tokens.refreshToken}`)
      .expect(401);

    const protectedRes = await request(app.getHttpServer())
      .get('/api/v1/auth-guard-probe/protected')
      .set('Authorization', `Bearer ${registerRes.body.tokens.accessToken}`)
      .expect(200);

    expect(protectedRes.body).toEqual({
      id: registerRes.body.user.id,
      email: 'guard@cadence.dev',
    });
  });

  it('registers auth endpoints in Swagger OpenAPI document', async () => {
    const docsRes = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    expect(docsRes.body.paths).toHaveProperty('/api/v1/auth/register');
    expect(docsRes.body.paths).toHaveProperty('/api/v1/auth/login');
    expect(docsRes.body.paths).toHaveProperty('/api/v1/auth/refresh');
    expect(docsRes.body.paths).toHaveProperty('/api/v1/auth/logout');
  });
});
