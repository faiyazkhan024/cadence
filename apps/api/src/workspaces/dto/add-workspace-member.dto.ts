import {
  AUTH_VALIDATION,
  normalizeEmail,
  WORKSPACE_ROLES,
  WORKSPACE_VALIDATION,
  type AddWorkspaceMemberRequest,
  type WorkspaceRole,
} from '@cadence/shared-types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class AddWorkspaceMemberDto implements AddWorkspaceMemberRequest {
  @ApiProperty({
    example: 'bob@cadence.dev',
    maxLength: AUTH_VALIDATION.email.maxLength,
  })
  @Transform(({ value }) => (typeof value === 'string' ? normalizeEmail(value) : value))
  @IsEmail({}, { message: AUTH_VALIDATION.email.invalidMessage })
  @MaxLength(AUTH_VALIDATION.email.maxLength, { message: AUTH_VALIDATION.email.maxLengthMessage })
  @IsNotEmpty({ message: AUTH_VALIDATION.email.requiredMessage })
  email!: string;

  @ApiPropertyOptional({
    enum: WORKSPACE_ROLES,
    default: 'member',
    example: 'member',
  })
  @IsOptional()
  @IsIn(WORKSPACE_ROLES, { message: WORKSPACE_VALIDATION.role.invalidMessage })
  role?: WorkspaceRole;
}
