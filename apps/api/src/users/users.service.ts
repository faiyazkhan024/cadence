import {
  AUTH_VALIDATION,
  normalizeName,
  type ChangePasswordResponse,
  type UserProfile,
} from '@cadence/shared-types';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { AppEnvironment } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { toUserProfile } from './mappers/user-profile.mapper';

const USER_PROFILE_SELECT = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  private readonly bcryptSaltRounds: number;

  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService<AppEnvironment, true>,
  ) {
    this.bcryptSaltRounds = configService.get('BCRYPT_SALT_ROUNDS', { infer: true });
  }

  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_PROFILE_SELECT,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return toUserProfile(user);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<UserProfile> {
    const data: Prisma.UserUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = normalizeName(dto.name);
    }
    if (dto.avatarUrl !== undefined) {
      data.avatarUrl = dto.avatarUrl;
    }

    if (Object.keys(data).length === 0) {
      return this.getProfile(userId);
    }

    try {
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data,
        select: USER_PROFILE_SELECT,
      });

      return toUserProfile(updated);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('User not found');
      }
      throw error;
    }
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<ChangePasswordResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const currentPasswordMatches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!currentPasswordMatches) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        details: [
          {
            field: 'currentPassword',
            message: 'Current password is incorrect',
            code: 'invalidCurrentPassword',
          },
        ],
      });
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        details: [
          {
            field: 'newPassword',
            message: AUTH_VALIDATION.password.sameAsCurrentMessage,
            code: 'sameAsCurrentPassword',
          },
        ],
      });
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, this.bcryptSaltRounds);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });

      // Revoke existing refresh tokens after password rotation.
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });

    return { passwordUpdated: true };
  }
}
