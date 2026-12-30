import type { CompleteSprintRequest } from '@cadence/shared-types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsUUID, ValidateIf } from 'class-validator';

export class CompleteSprintDto implements CompleteSprintRequest {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Optional target planned sprint ID for incomplete tasks; omit or pass null to roll back to Backlog.',
    example: '880e8400-e29b-41d4-a716-446655440003',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID('4', { message: 'targetSprintId must be a valid UUID' })
  targetSprintId?: string | null;
}
