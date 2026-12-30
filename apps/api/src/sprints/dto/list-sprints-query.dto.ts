import {
  SPRINT_STATUSES,
  SPRINT_VALIDATION,
  type ListSprintsQuery,
  type SprintStatus,
} from '@cadence/shared-types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export class ListSprintsQueryDto implements ListSprintsQuery {
  @ApiPropertyOptional({
    enum: SPRINT_STATUSES,
    example: 'active',
  })
  @IsOptional()
  @IsIn(SPRINT_STATUSES, { message: SPRINT_VALIDATION.status.invalidMessage })
  status?: SprintStatus;
}
