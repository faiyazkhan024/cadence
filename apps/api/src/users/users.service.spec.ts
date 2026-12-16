import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { AppEnvironment } from '../config/env.validation';
import type { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

function createConfigMock(): ConfigService<AppEnvironment, true> {
  return {
    get: jest.fn((key: keyof AppEnvironment) => (key === 'BCRYPT_SALT_ROUNDS' ? 4 : undefined)),
  } as unknown as ConfigService<AppEnvironment, true>;
}

describe('UsersService', () => {
  const now = new Date('2026-12-16T13:00:00.000Z');
  let prismaMock: {
    user: { findUnique: jest.Mock; update: jest.Mock };
    refreshToken: { updateMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: UsersService;

  beforeEach(() => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      refreshToken: {
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };

    service = new UsersService(prismaMock as unknown as PrismaService, createConfigMock());
  });

  it('returns the mapped UserProfile and throws NotFoundException when missing', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      avatarUrl: null,
      createdAt: now,
      updatedAt: now,
    });

    await expect(service.getProfile('user-1')).resolves.toEqual({
      id: 'user-1',
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      avatarUrl: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });

    prismaMock.user.findUnique.mockResolvedValue(null);
    await expect(service.getProfile('missing')).rejects.toThrow(NotFoundException);
  });

  it('updates name and avatarUrl, skips DB write on empty payload, and maps P2025 to NotFoundException', async () => {
    prismaMock.user.update.mockResolvedValue({
      id: 'user-1',
      email: 'alice@cadence.dev',
      name: 'Alice Chen',
      avatarUrl: 'https://cdn.example.com/a.png',
      createdAt: now,
      updatedAt: now,
    });

    const updated = await service.updateProfile('user-1', {
      name: '  Alice Chen  ',
      avatarUrl: 'https://cdn.example.com/a.png',
    });

    expect(updated.name).toBe('Alice Chen');
    expect(updated.avatarUrl).toBe('https://cdn.example.com/a.png');
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { name: 'Alice Chen', avatarUrl: 'https://cdn.example.com/a.png' },
      select: expect.any(Object),
    });

    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'alice@cadence.dev',
      name: 'Alice Chen',
      avatarUrl: 'https://cdn.example.com/a.png',
      createdAt: now,
      updatedAt: now,
    });
    await expect(service.updateProfile('user-1', {})).resolves.toMatchObject({ id: 'user-1' });
    expect(prismaMock.user.update).toHaveBeenCalledTimes(1);

    prismaMock.user.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Missing', {
        code: 'P2025',
        clientVersion: '6.19.3',
      }),
    );
    await expect(service.updateProfile('missing', { name: 'Bob' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('validates current password, hashes new password, and revokes active refresh tokens', async () => {
    const oldHash = await bcrypt.hash('OldPass123', 4);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      passwordHash: oldHash,
    });

    await expect(
      service.changePassword('user-1', {
        currentPassword: 'WrongPassword1',
        newPassword: 'NewPass456',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.changePassword('user-1', {
        currentPassword: 'OldPass123',
        newPassword: 'OldPass123',
      }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.user.update.mockResolvedValue({ id: 'user-1' });
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 2 });

    await expect(
      service.changePassword('user-1', {
        currentPassword: 'OldPass123',
        newPassword: 'NewPass456',
      }),
    ).resolves.toEqual({ passwordUpdated: true });

    const updateArg = prismaMock.user.update.mock.calls[0][0] as {
      data: { passwordHash: string };
    };
    await expect(bcrypt.compare('NewPass456', updateArg.data.passwordHash)).resolves.toBe(true);
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
