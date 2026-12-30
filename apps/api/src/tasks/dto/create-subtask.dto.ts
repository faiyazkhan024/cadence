import {
  normalizeSubtaskTitle,
  TASK_VALIDATION,
  type CreateSubtaskRequest,
} from '@cadence/shared-types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateSubtaskDto implements CreateSubtaskRequest {
  @ApiProperty({
    example: 'Write unit tests for subtask toggle endpoint',
    minLength: TASK_VALIDATION.subtask.minLength,
    maxLength: TASK_VALIDATION.subtask.maxLength,
  })
  @Transform(({ value }) => (typeof value === 'string' ? normalizeSubtaskTitle(value) : value))
  @IsString()
  @MinLength(TASK_VALIDATION.subtask.minLength, {
    message: TASK_VALIDATION.subtask.requiredMessage,
  })
  @MaxLength(TASK_VALIDATION.subtask.maxLength, {
    message: TASK_VALIDATION.subtask.maxLengthMessage,
  })
  @IsNotEmpty({ message: TASK_VALIDATION.subtask.requiredMessage })
  title!: string;

  @ApiPropertyOptional({ type: Number, example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  position?: number;
}
