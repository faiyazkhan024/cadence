import type {
  AuthSessionResponse,
  AuthTokens,
  LogoutResponse,
  UserProfile,
} from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';

export class UserProfileDto implements UserProfile {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'alice@cadence.dev' })
  email!: string;

  @ApiProperty({ example: 'Alice Johnson' })
  name!: string;

  @ApiProperty({ type: String, nullable: true, example: null })
  avatarUrl!: string | null;

  @ApiProperty({ example: '2026-12-16T12:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-12-16T12:00:00.000Z' })
  updatedAt!: string;
}

export class AuthTokensDto implements AuthTokens {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  refreshToken!: string;

  @ApiProperty({ enum: ['Bearer'], example: 'Bearer' })
  tokenType!: 'Bearer';

  @ApiProperty({ example: 900, description: 'Access token lifetime in seconds' })
  expiresIn!: number;
}

export class AuthSessionResponseDto implements AuthSessionResponse {
  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;

  @ApiProperty({ type: AuthTokensDto })
  tokens!: AuthTokensDto;
}

export class LogoutResponseDto implements LogoutResponse {
  @ApiProperty({ example: true })
  loggedOut!: boolean;
}
