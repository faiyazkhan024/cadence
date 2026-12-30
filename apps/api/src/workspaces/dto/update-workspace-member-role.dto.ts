import {
  WORKSPACE_ROLES,
  WORKSPACE_VALIDATION,
  type UpdateWorkspaceMemberRoleRequest,
  type WorkspaceRole,
} from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty } from 'class-validator';

export class UpdateWorkspaceMemberRoleDto implements UpdateWorkspaceMemberRoleRequest {
  @ApiProperty({
    enum: WORKSPACE_ROLES,
    example: 'admin',
  })
  @IsIn(WORKSPACE_ROLES, { message: WORKSPACE_VALIDATION.role.invalidMessage })
  @IsNotEmpty({ message: WORKSPACE_VALIDATION.role.invalidMessage })
  role!: WorkspaceRole;
}
