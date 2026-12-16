import { AUTH_VALIDATION, normalizeEmail, type LoginRequest } from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto implements LoginRequest {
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
    example: 'CadencePass123',
    maxLength: AUTH_VALIDATION.password.maxLength,
  })
  @IsString()
  @MaxLength(AUTH_VALIDATION.password.maxLength, {
    message: AUTH_VALIDATION.password.maxLengthMessage,
  })
  @IsNotEmpty({ message: AUTH_VALIDATION.password.requiredMessage })
  password!: string;
}
