import {
  normalizeCommentBody,
  TASK_VALIDATION,
  type UpdateTaskCommentRequest,
} from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateTaskCommentDto implements UpdateTaskCommentRequest {
  @ApiProperty({
    example: 'Updated verification notes after QA sign-off.',
    minLength: TASK_VALIDATION.comment.minLength,
    maxLength: TASK_VALIDATION.comment.maxLength,
  })
  @Transform(({ value }) => (typeof value === 'string' ? normalizeCommentBody(value) : value))
  @IsString()
  @MinLength(TASK_VALIDATION.comment.minLength, {
    message: TASK_VALIDATION.comment.requiredMessage,
  })
  @MaxLength(TASK_VALIDATION.comment.maxLength, {
    message: TASK_VALIDATION.comment.maxLengthMessage,
  })
  @IsNotEmpty({ message: TASK_VALIDATION.comment.requiredMessage })
  body!: string;
}
