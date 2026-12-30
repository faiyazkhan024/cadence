import {
  normalizeSubtaskTitle,
  TASK_VALIDATION,
  type UpdateSubtaskRequest,
} from '@cadence/shared-types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateSubtaskDto implements UpdateSubtaskRequest {
  @ApiPropertyOptional({
    example: 'Write unit & integration tests for subtasks',
    minLength: TASK_VALIDATION.subtask.minLength,
    maxLength: TASK_VALIDATION.subtask.maxLength,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? normalizeSubtaskTitle(value) : value))
  @IsString()
  @MinLength(TASK_VALIDATION.subtask.minLength, {
    message: TASK_VALIDATION.subtask.requiredMessage,
  })
  @MaxLength(TASK_VALIDATION.subtask.maxLength, {
    message: TASK_VALIDATION.subtask.maxLengthMessage,
  })
  @IsNotEmpty({ message: TASK_VALIDATION.subtask.requiredMessage })
  title?: string;

  @ApiPropertyOptional({ type: Boolean, example: true })
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;

  @ApiPropertyOptional({ type: Number, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  position?: number;
}
