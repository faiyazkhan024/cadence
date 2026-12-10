import type { HealthCheckResponse, ServiceStatus } from '@cadence/shared-types';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Computes current API and PostgreSQL health status.
   */
  async getHealth(): Promise<HealthCheckResponse> {
    const isDatabaseUp = await this.prisma.checkConnection();
    const databaseStatus: ServiceStatus = isDatabaseUp ? 'up' : 'down';

    return {
      status: isDatabaseUp ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: Number(process.uptime().toFixed(2)),
      version: process.env.npm_package_version ?? '0.1.0',
      services: {
        api: 'up',
        database: databaseStatus,
      },
    };
  }
}
