import type {
  HealthCheckResponse,
  HealthCheckServices,
  HealthStatus,
  ServiceStatus,
} from '@cadence/shared-types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const SERVICE_STATUSES: readonly ServiceStatus[] = ['up', 'down'];
const HEALTH_STATUSES: readonly HealthStatus[] = ['ok', 'degraded', 'error'];

export class HealthCheckServicesDto implements HealthCheckServices {
  @ApiProperty({ enum: SERVICE_STATUSES, example: 'up' })
  api!: ServiceStatus;

  @ApiProperty({ enum: SERVICE_STATUSES, example: 'up' })
  database!: ServiceStatus;
}

export class HealthCheckResponseDto implements HealthCheckResponse {
  @ApiProperty({ enum: HEALTH_STATUSES, example: 'ok' })
  status!: HealthStatus;

  @ApiProperty({ example: '2026-12-10T15:18:00.000Z' })
  timestamp!: string;

  @ApiProperty({ example: 42.5 })
  uptime!: number;

  @ApiPropertyOptional({ example: '0.1.0' })
  version?: string;

  @ApiProperty({ type: HealthCheckServicesDto })
  services!: HealthCheckServicesDto;
}
