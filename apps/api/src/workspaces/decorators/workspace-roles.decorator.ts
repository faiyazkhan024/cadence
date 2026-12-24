import type { WorkspaceRole } from '@cadence/shared-types';
import { SetMetadata } from '@nestjs/common';

export const WORKSPACE_ROLES_KEY = 'workspaceRoles';

/**
 * Restricts a workspace-scoped route to specific `WorkspaceRole` values.
 * When omitted while `WorkspaceRoleGuard` is active, any workspace member is allowed.
 */
export const WorkspaceRoles = (...roles: WorkspaceRole[]) =>
  SetMetadata(WORKSPACE_ROLES_KEY, roles);
