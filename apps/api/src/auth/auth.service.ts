import { createHash, randomUUID } from 'node:crypto';
import {
  normalizeEmail,
  normalizeName,
  type AuthenticatedUser,
  type AuthSessionResponse,
  type AuthTokens,
  type JwtAccessPayload,
  type LogoutResponse,
  type RefreshTokenResponse,
  type UserProfile,
} from '@cadence/shared-types';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, type User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  DEV_JWT_ACCESS_SECRET,
  DEV_JWT_REFRESH_SECRET,
  type AppEnvironment,
} from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';

interface JwtRefreshPayload {
  sub: string;
  jti: string;
  type: 'refresh';
  iat?: number;
  exp?: number;
}

// Valid 60-character bcrypt hash used to equalize timing when login email is not found.
const DUMMY_BCRYPT_HASH = '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly accessExpiresIn: number;
  private readonly refreshExpiresIn: number;
  private readonly bcryptSaltRounds: number;
  private readonly nodeEnv: AppEnvironment['NODE_ENV'];

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    configService: ConfigService<AppEnvironment, true>,
  ) {
    this.nodeEnv = configService.get('NODE_ENV', { infer: true });
    this.accessSecret = configService.get('JWT_ACCESS_SECRET', { infer: true });
    this.refreshSecret = configService.get('JWT_REFRESH_SECRET', { infer: true });
    this.accessExpiresIn = configService.get('JWT_ACCESS_EXPIRES_IN', { infer: true });
    this.refreshExpiresIn = configService.get('JWT_REFRESH_EXPIRES_IN', { infer: true });
    this.bcryptSaltRounds = configService.get('BCRYPT_SALT_ROUNDS', { infer: true });
  }

  onModuleInit(): void {
    if (
      this.nodeEnv === 'development' &&
      (this.accessSecret === DEV_JWT_ACCESS_SECRET || this.refreshSecret === DEV_JWT_REFRESH_SECRET)
    ) {
      this.logger.warn(
        'Using development fallback JWT secrets. Set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET in apps/api/.env.',
      );
    }
  }

  async register(dto: RegisterDto): Promise<AuthSessionResponse> {
    const email = normalizeEmail(dto.email);
    const name = normalizeName(dto.name);

    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      this.throwDuplicateEmailConflict();
    }

    const passwordHash = await bcrypt.hash(dto.password, this.bcryptSaltRounds);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            name,
            passwordHash,
          },
        });

        const tokens = await this.issueAndStoreTokenPair(tx, user);

        return {
          user: this.toUserProfile(user),
          tokens,
        };
      });
    } catch (error) {
      if (this.isUniqueEmailViolation(error)) {
        this.throwDuplicateEmailConflict();
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthSessionResponse> {
    const email = normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user ? user.passwordHash : DUMMY_BCRYPT_HASH,
    );

    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.issueAndStoreTokenPair(this.prisma, user);

    return {
      user: this.toUserProfile(user),
      tokens,
    };
  }

  async refresh(dto: RefreshTokenDto): Promise<RefreshTokenResponse> {
    await this.verifyRefreshJwt(dto.refreshToken);

    const tokenHash = this.hashToken(dto.refreshToken);
    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const now = new Date();
    if (storedToken.revokedAt !== null) {
      // Reuse of a rotated/revoked token invalidates all active sessions for the user.
      await this.prisma.refreshToken.updateMany({
        where: { userId: storedToken.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (storedToken.expiresAt <= now) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    const rotatedTokens = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { id: storedToken.id, revokedAt: null },
        data: { revokedAt: now },
      });

      if (revoked.count !== 1) {
        return null;
      }

      return this.issueAndStoreTokenPair(tx, storedToken.user);
    });

    if (!rotatedTokens) {
      throw new UnauthorizedException('Refresh token has already been used');
    }

    return rotatedTokens;
  }

  async logout(dto: LogoutDto, currentUser?: AuthenticatedUser): Promise<LogoutResponse> {
    const now = new Date();

    if (dto.allSessions) {
      let targetUserId = currentUser?.id;

      if (!targetUserId && dto.refreshToken) {
        const payload = await this.verifyRefreshJwt(dto.refreshToken);
        targetUserId = payload.sub;
      }

      if (!targetUserId) {
        throw new UnauthorizedException('Authentication required to revoke all sessions');
      }

      await this.prisma.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: now },
      });

      return { loggedOut: true };
    }

    if (dto.refreshToken) {
      const tokenHash = this.hashToken(dto.refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: now },
      });

      return { loggedOut: true };
    }

    if (currentUser) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: currentUser.id, revokedAt: null },
        data: { revokedAt: now },
      });

      return { loggedOut: true };
    }

    throw new BadRequestException('Provide a refreshToken or Bearer token to log out');
  }

  private async issueAndStoreTokenPair(
    db: Prisma.TransactionClient | PrismaService,
    user: Pick<User, 'id' | 'email'>,
  ): Promise<AuthTokens> {
    const accessPayload: JwtAccessPayload = {
      sub: user.id,
      email: user.email,
      type: 'access',
    };

    const refreshPayload: JwtRefreshPayload = {
      sub: user.id,
      jti: randomUUID(),
      type: 'refresh',
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.accessSecret,
        expiresIn: this.accessExpiresIn,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.refreshSecret,
        expiresIn: this.refreshExpiresIn,
      }),
    ]);

    await db.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + this.refreshExpiresIn * 1000),
      },
    });

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessExpiresIn,
    };
  }

  private async verifyRefreshJwt(token: string): Promise<JwtRefreshPayload> {
    try {
      const payload = await this.jwtService.verifyAsync<JwtRefreshPayload>(token, {
        secret: this.refreshSecret,
      });

      if (!payload?.sub || !payload?.jti || payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid refresh token');
      }

      return payload;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private toUserProfile(user: User): UserProfile {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  private isUniqueEmailViolation(error: unknown): boolean {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
      return false;
    }
    const target = error.meta?.target;
    return Array.isArray(target) ? target.includes('email') : true;
  }

  private throwDuplicateEmailConflict(): never {
    throw new ConflictException({
      statusCode: 409,
      error: 'Conflict',
      message: 'An account with this email already exists',
      details: [
        {
          field: 'email',
          message: 'An account with this email already exists',
          code: 'uniqueEmail',
        },
      ],
    });
  }
}
