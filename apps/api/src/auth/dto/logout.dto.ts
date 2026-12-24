import { AUTH_VALIDATION, type LogoutRequest } from '@cadence/shared-types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class LogoutDto implements LogoutRequest {
  @ApiPropertyOptional({
    description: 'Refresh token to revoke for the current session',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsOptional()
  @IsString()
  @MaxLength(AUTH_VALIDATION.refreshToken.maxLength)
  @IsNotEmpty({ message: AUTH_VALIDATION.refreshToken.requiredMessage })
  refreshToken?: string;

  @ApiPropertyOptional({
    description: 'When true, revokes all active refresh tokens for the user',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  allSessions?: boolean;
}
