import type { HealthCheckResponse } from '@cadence/shared-types';
import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthCheckResponseDto } from './dto/health-check-response.dto';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check API and PostgreSQL database health' })
  @ApiOkResponse({
    description: 'Current API and PostgreSQL connectivity status',
    type: HealthCheckResponseDto,
  })
  async check(): Promise<HealthCheckResponse> {
    return this.healthService.getHealth();
  }
}
