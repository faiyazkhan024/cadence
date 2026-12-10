import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import type { AppEnvironment } from '../config/env.validation';

/**
 * NestJS lifecycle-managed Prisma database client.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly databaseConfigured: boolean;

  constructor(configService: ConfigService<AppEnvironment, true>) {
    const databaseUrl = configService.get('DATABASE_URL', { infer: true });
    super(
      databaseUrl
        ? {
            datasources: {
              db: { url: databaseUrl },
            },
          }
        : undefined,
    );
    this.databaseConfigured = Boolean(databaseUrl);
  }

  isDatabaseConfigured(): boolean {
    return this.databaseConfigured;
  }

  async onModuleInit(): Promise<void> {
    if (!this.databaseConfigured) {
      this.logger.warn('DATABASE_URL is not set; skipping initial PostgreSQL connection.');
      return;
    }

    try {
      await this.$connect();
      this.logger.log('Connected to PostgreSQL via Prisma.');
    } catch (error) {
      this.logger.error(
        'Initial PostgreSQL connection failed.',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /**
   * Executes a lightweight query to verify live PostgreSQL connectivity.
   */
  async checkConnection(): Promise<boolean> {
    if (!this.databaseConfigured) {
      return false;
    }

    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.databaseConfigured) {
      await this.$disconnect();
    }
  }
}
