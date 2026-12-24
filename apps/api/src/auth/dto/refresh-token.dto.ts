import { AUTH_VALIDATION, type RefreshTokenRequest } from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RefreshTokenDto implements RefreshTokenRequest {
  @ApiProperty({
    description: 'JWT refresh token issued during login, registration, or previous refresh',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  @MaxLength(AUTH_VALIDATION.refreshToken.maxLength)
  @IsNotEmpty({ message: AUTH_VALIDATION.refreshToken.requiredMessage })
  refreshToken!: string;
}
