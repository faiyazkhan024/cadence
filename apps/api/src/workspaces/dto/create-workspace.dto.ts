import {
  normalizeWorkspaceName,
  normalizeWorkspaceSlug,
  WORKSPACE_VALIDATION,
  type CreateWorkspaceRequest,
} from '@cadence/shared-types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateWorkspaceDto implements CreateWorkspaceRequest {
  @ApiProperty({
    example: 'Core Platform',
    minLength: WORKSPACE_VALIDATION.name.minLength,
    maxLength: WORKSPACE_VALIDATION.name.maxLength,
  })
  @Transform(({ value }) => (typeof value === 'string' ? normalizeWorkspaceName(value) : value))
  @IsString()
  @MinLength(WORKSPACE_VALIDATION.name.minLength, {
    message: WORKSPACE_VALIDATION.name.minLengthMessage,
  })
  @MaxLength(WORKSPACE_VALIDATION.name.maxLength, {
    message: WORKSPACE_VALIDATION.name.maxLengthMessage,
  })
  @IsNotEmpty({ message: WORKSPACE_VALIDATION.name.requiredMessage })
  name!: string;

  @ApiPropertyOptional({
    example: 'core-platform',
    minLength: WORKSPACE_VALIDATION.slug.minLength,
    maxLength: WORKSPACE_VALIDATION.slug.maxLength,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }
    const normalized = normalizeWorkspaceSlug(value);
    return normalized.length === 0 ? undefined : normalized;
  })
  @IsString()
  @MinLength(WORKSPACE_VALIDATION.slug.minLength, {
    message: WORKSPACE_VALIDATION.slug.minLengthMessage,
  })
  @MaxLength(WORKSPACE_VALIDATION.slug.maxLength, {
    message: WORKSPACE_VALIDATION.slug.maxLengthMessage,
  })
  @Matches(WORKSPACE_VALIDATION.slug.pattern, {
    message: WORKSPACE_VALIDATION.slug.invalidMessage,
  })
  slug?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Sprint planning and core backend services.',
    maxLength: WORKSPACE_VALIDATION.description.maxLength,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') {
      return value;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(WORKSPACE_VALIDATION.description.maxLength, {
    message: WORKSPACE_VALIDATION.description.maxLengthMessage,
  })
  description?: string | null;
}
