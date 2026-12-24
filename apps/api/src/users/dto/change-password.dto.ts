import { AUTH_VALIDATION, type ChangePasswordRequest } from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto implements ChangePasswordRequest {
  @ApiProperty({
    example: 'OldPassword123',
    maxLength: AUTH_VALIDATION.password.maxLength,
  })
  @IsString()
  @MaxLength(AUTH_VALIDATION.password.maxLength, {
    message: AUTH_VALIDATION.password.maxLengthMessage,
  })
  @IsNotEmpty({ message: AUTH_VALIDATION.password.requiredMessage })
  currentPassword!: string;

  @ApiProperty({
    example: 'NewPassword456',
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
  newPassword!: string;
}
