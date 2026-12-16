import {
  AUTH_VALIDATION,
  isValidAvatarUrl,
  normalizeName,
  type UpdateProfileRequest,
} from '@cadence/shared-types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  Validate,
} from 'class-validator';

@ValidatorConstraint({ name: 'isValidAvatarUrl', async: false })
class IsValidAvatarUrlConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && isValidAvatarUrl(value);
  }

  defaultMessage(): string {
    return AUTH_VALIDATION.avatarUrl.invalidMessage;
  }
}

export class UpdateProfileDto implements UpdateProfileRequest {
  @ApiPropertyOptional({
    example: 'Alice Chen',
    minLength: AUTH_VALIDATION.name.minLength,
    maxLength: AUTH_VALIDATION.name.maxLength,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? normalizeName(value) : value))
  @IsString()
  @MinLength(AUTH_VALIDATION.name.minLength, { message: AUTH_VALIDATION.name.minLengthMessage })
  @MaxLength(AUTH_VALIDATION.name.maxLength, { message: AUTH_VALIDATION.name.maxLengthMessage })
  @IsNotEmpty({ message: AUTH_VALIDATION.name.requiredMessage })
  name?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'https://cdn.example.com/avatars/alice.png',
    maxLength: AUTH_VALIDATION.avatarUrl.maxLength,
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
  @IsString({ message: AUTH_VALIDATION.avatarUrl.invalidMessage })
  @MaxLength(AUTH_VALIDATION.avatarUrl.maxLength, {
    message: AUTH_VALIDATION.avatarUrl.maxLengthMessage,
  })
  @Validate(IsValidAvatarUrlConstraint)
  avatarUrl?: string | null;
}
