import {
  normalizeCommentBody,
  TASK_VALIDATION,
  type CreateTaskCommentRequest,
} from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateTaskCommentDto implements CreateTaskCommentRequest {
  @ApiProperty({
    example: 'Verified the webhook retry behavior on staging.',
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
