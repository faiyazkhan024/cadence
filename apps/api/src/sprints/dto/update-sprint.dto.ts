import {
  normalizeSprintGoal,
  normalizeSprintName,
  SPRINT_VALIDATION,
  type UpdateSprintRequest,
} from '@cadence/shared-types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateSprintDto implements UpdateSprintRequest {
  @ApiPropertyOptional({
    example: 'Sprint 14 — Payments & Checkout',
    minLength: SPRINT_VALIDATION.name.minLength,
    maxLength: SPRINT_VALIDATION.name.maxLength,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? normalizeSprintName(value) : value))
  @IsString()
  @MinLength(SPRINT_VALIDATION.name.minLength, {
    message: SPRINT_VALIDATION.name.minLengthMessage,
  })
  @MaxLength(SPRINT_VALIDATION.name.maxLength, {
    message: SPRINT_VALIDATION.name.maxLengthMessage,
  })
  @IsNotEmpty({ message: SPRINT_VALIDATION.name.requiredMessage })
  name?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Finalize webhook retries and order confirmation emails.',
    maxLength: SPRINT_VALIDATION.goal.maxLength,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? normalizeSprintGoal(value) : value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(SPRINT_VALIDATION.goal.maxLength, {
    message: SPRINT_VALIDATION.goal.maxLengthMessage,
  })
  goal?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '2026-12-01T00:00:00.000Z',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsISO8601({}, { message: SPRINT_VALIDATION.dates.invalidDateMessage })
  startDate?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '2026-12-14T23:59:59.000Z',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsISO8601({}, { message: SPRINT_VALIDATION.dates.invalidDateMessage })
  endDate?: string | null;
}
