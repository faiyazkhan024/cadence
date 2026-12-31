import { TASK_FILTER_TOKENS, type TaskAnalyticsQuery } from '@cadence/shared-types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, Matches } from 'class-validator';

const SPRINT_UUID_OR_BACKLOG_PATTERN = new RegExp(
  `^(?:${TASK_FILTER_TOKENS.BACKLOG_SPRINT}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$`,
  'i',
);

export class TaskAnalyticsQueryDto implements TaskAnalyticsQuery {
  @ApiPropertyOptional({
    description: `Filter analytics to a Sprint UUID or "${TASK_FILTER_TOKENS.BACKLOG_SPRINT}"`,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @Matches(SPRINT_UUID_OR_BACKLOG_PATTERN, {
    message: `sprintId must be a valid UUID or "${TASK_FILTER_TOKENS.BACKLOG_SPRINT}"`,
  })
  sprintId?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false' || value === undefined || value === '') return false;
    return value;
  })
  @IsBoolean()
  includeArchived?: boolean = false;
}
