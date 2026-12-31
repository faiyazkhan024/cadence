import {
  TASK_STATUSES,
  TASK_VALIDATION,
  type MoveTaskRequest,
  type TaskStatus,
} from '@cadence/shared-types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Min, ValidateIf } from 'class-validator';

export class MoveTaskDto implements MoveTaskRequest {
  @ApiProperty({ enum: TASK_STATUSES, example: 'in_progress' })
  @IsIn(TASK_STATUSES, { message: TASK_VALIDATION.status.invalidMessage })
  status!: TaskStatus;

  @ApiProperty({
    example: 0,
    minimum: 0,
    description: 'Zero-based target index within the destination column (clamped to column bounds)',
  })
  @Type(() => Number)
  @IsInt({ message: 'position must be an integer' })
  @Min(0, { message: 'position must be at least 0' })
  position!: number;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    format: 'uuid',
    description: 'Optional target sprint UUID, or null to move the task to backlog',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === '') return null;
    return value;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID('4', { message: 'sprintId must be a valid UUID' })
  sprintId?: string | null;
}
