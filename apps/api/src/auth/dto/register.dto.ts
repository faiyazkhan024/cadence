import {
  AUTH_VALIDATION,
  normalizeEmail,
  normalizeName,
  type RegisterRequest,
} from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto implements RegisterRequest {
  @ApiProperty({
    example: 'alice@cadence.dev',
    maxLength: AUTH_VALIDATION.email.maxLength,
  })
  @Transform(({ value }) => (typeof value === 'string' ? normalizeEmail(value) : value))
  @IsEmail({}, { message: AUTH_VALIDATION.email.invalidMessage })
  @MaxLength(AUTH_VALIDATION.email.maxLength, { message: AUTH_VALIDATION.email.maxLengthMessage })
  @IsNotEmpty({ message: AUTH_VALIDATION.email.requiredMessage })
  email!: string;

  @ApiProperty({
    example: 'Alice Johnson',
    minLength: AUTH_VALIDATION.name.minLength,
    maxLength: AUTH_VALIDATION.name.maxLength,
  })
  @Transform(({ value }) => (typeof value === 'string' ? normalizeName(value) : value))
  @IsString()
  @MinLength(AUTH_VALIDATION.name.minLength, { message: AUTH_VALIDATION.name.minLengthMessage })
  @MaxLength(AUTH_VALIDATION.name.maxLength, { message: AUTH_VALIDATION.name.maxLengthMessage })
  @IsNotEmpty({ message: AUTH_VALIDATION.name.requiredMessage })
  name!: string;

  @ApiProperty({
    example: 'CadencePass123',
    minLength: AUTH_VALIDATION.password.minLength,
    maxLength: AUTH_VALIDATION.password.maxLength,
    description: AUTH_VALIDATION.password.complexityMessage,
  })
  @IsString()
  @MinLength(AUTH_VALIDATION.password.minLength, {
    message: AUTH_VALIDATION.password.minLengthMessage,
  })
  @MaxLength(AUTH_VALIDATION.password.maxLength, {
    message: AUTH_VALIDATION.password.maxLengthMessage,
  })
  @Matches(AUTH_VALIDATION.password.complexityPattern, {
    message: AUTH_VALIDATION.password.complexityMessage,
  })
  @IsNotEmpty({ message: AUTH_VALIDATION.password.requiredMessage })
  password!: string;
}
