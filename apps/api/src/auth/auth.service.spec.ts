import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { AppEnvironment } from '../config/env.validation';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

function createConfigMock(): ConfigService<AppEnvironment, true> {
  const values: Partial<AppEnvironment> = {
    NODE_ENV: 'test',
    JWT_ACCESS_SECRET: 'test-access-secret-at-least-16-chars',
    JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-16-chars',
    JWT_ACCESS_EXPIRES_IN: 900,
    JWT_REFRESH_EXPIRES_IN: 604800,
    BCRYPT_SALT_ROUNDS: 4,
  };

  return {
    get: jest.fn((key: keyof AppEnvironment) => values[key]),
  } as unknown as ConfigService<AppEnvironment, true>;
}

describe('AuthService', () => {
  const now = new Date('2026-12-16T12:00:00.000Z');
  let prismaMock: {
    user: { findUnique: jest.Mock; create: jest.Mock };
    refreshToken: { findUnique: jest.Mock; create: jest.Mock; updateMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let jwtService: JwtService;
  let service: AuthService;

  beforeEach(() => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      refreshToken: {
        findUnique: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };

    jwtService = new JwtService();
    service = new AuthService(
      prismaMock as unknown as PrismaService,
      jwtService,
      createConfigMock(),
    );
  });

  it('registers a new user, hashes password with bcrypt, stores hashed refresh token, and omits passwordHash', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockImplementation(
      async ({ data }: { data: { email: string; name: string; passwordHash: string } }) => ({
        id: 'user-uuid-1',
        email: data.email,
        name: data.name,
        passwordHash: data.passwordHash,
        avatarUrl: null,
        createdAt: now,
        updatedAt: now,
      }),
    );
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'token-1' });

    const result = await service.register({
      email: '  Alice@Cadence.DEV ',
      name: '  Alice Johnson ',
      password: 'Password123',
    });

    expect(result.user).toEqual({
      id: 'user-uuid-1',
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      avatarUrl: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });
    expect(result.user).not.toHaveProperty('passwordHash');
    expect(result.tokens.tokenType).toBe('Bearer');
    expect(result.tokens.expiresIn).toBe(900);

    const createUserArg = prismaMock.user.create.mock.calls[0][0] as {
      data: { passwordHash: string };
    };
    expect(createUserArg.data.passwordHash).not.toBe('Password123');
    await expect(bcrypt.compare('Password123', createUserArg.data.passwordHash)).resolves.toBe(
      true,
    );

    const createTokenArg = prismaMock.refreshToken.create.mock.calls[0][0] as {
      data: { tokenHash: string; userId: string };
    };
    const expectedHash = createHash('sha256').update(result.tokens.refreshToken).digest('hex');
    expect(createTokenArg.data.userId).toBe('user-uuid-1');
    expect(createTokenArg.data.tokenHash).toBe(expectedHash);
  });

  it('throws ConflictException with email field detail when email already exists', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'existing-user' });

    await expect(
      service.register({
        email: 'alice@cadence.dev',
        name: 'Alice',
        password: 'Password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('handles Prisma P2002 unique constraint violation on register as ConflictException', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique failed', {
        code: 'P2002',
        clientVersion: '6.19.3',
        meta: { target: ['email'] },
      }),
    );

    await expect(
      service.register({
        email: 'alice@cadence.dev',
        name: 'Alice',
        password: 'Password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('authenticates valid credentials on login and rejects invalid passwords', async () => {
    const passwordHash = await bcrypt.hash('Password123', 4);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-uuid-1',
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      passwordHash,
      avatarUrl: null,
      createdAt: now,
      updatedAt: now,
    });
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'token-1' });

    const session = await service.login({
      email: 'ALICE@cadence.dev',
      password: 'Password123',
    });

    expect(session.user.email).toBe('alice@cadence.dev');
    expect(session.tokens.accessToken).toBeTruthy();

    await expect(
      service.login({
        email: 'alice@cadence.dev',
        password: 'WrongPassword1',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rotates refresh tokens and revokes all user sessions if a revoked token is reused', async () => {
    const refreshToken = await jwtService.signAsync(
      { sub: 'user-uuid-1', jti: 'jti-1', type: 'refresh' },
      { secret: 'test-refresh-secret-at-least-16-chars', expiresIn: 604800 },
    );
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');

    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      userId: 'user-uuid-1',
      tokenHash,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      createdAt: now,
      user: {
        id: 'user-uuid-1',
        email: 'alice@cadence.dev',
      },
    });
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'rt-2' });

    const rotated = await service.refresh({ refreshToken });
    expect(rotated.accessToken).toBeTruthy();
    expect(rotated.refreshToken).not.toBe(refreshToken);
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: 'rt-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });

    // Simulate token reuse (revokedAt is now populated)
    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      userId: 'user-uuid-1',
      tokenHash,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(),
      createdAt: now,
      user: { id: 'user-uuid-1', email: 'alice@cadence.dev' },
    });

    await expect(service.refresh({ refreshToken })).rejects.toThrow(UnauthorizedException);
    expect(prismaMock.refreshToken.updateMany).toHaveBeenLastCalledWith({
      where: { userId: 'user-uuid-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('revokes refresh tokens on logout and rejects empty logout requests', async () => {
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

    await expect(service.logout({ refreshToken: 'raw-token' })).resolves.toEqual({
      loggedOut: true,
    });
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        tokenHash: createHash('sha256').update('raw-token').digest('hex'),
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });

    await expect(
      service.logout({ allSessions: true }, { id: 'user-uuid-1', email: 'alice@cadence.dev' }),
    ).resolves.toEqual({ loggedOut: true });
    expect(prismaMock.refreshToken.updateMany).toHaveBeenLastCalledWith({
      where: { userId: 'user-uuid-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });

    await expect(service.logout({})).rejects.toThrow(BadRequestException);
  });
});
