import type { UserSummary } from './auth.types';

/**
 * Supported workspace membership roles matching Prisma `WorkspaceRole`.
 */
export const WORKSPACE_ROLES = ['admin', 'member'] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

/**
 * Runtime role constants for workspace authorization checks and UI badges.
 */
export const WORKSPACE_ROLE = {
  ADMIN: 'admin',
  MEMBER: 'member',
} as const satisfies Record<string, WorkspaceRole>;

/**
 * Core workspace entity contract.
 */
export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Workspace representation enriched with the current user's role and member count.
 */
export interface WorkspaceSummary extends Workspace {
  role: WorkspaceRole;
  memberCount: number;
}

/**
 * Workspace membership entry returned in member lists and workspace details.
 */
export interface WorkspaceMemberProfile {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  user: UserSummary;
  createdAt: string;
  updatedAt: string;
}

/**
 * Detailed workspace payload including active members.
 */
export interface WorkspaceDetail extends WorkspaceSummary {
  members: WorkspaceMemberProfile[];
}

/**
 * Payload for `POST /api/v1/workspaces`.
 */
export interface CreateWorkspaceRequest {
  name: string;
  slug?: string;
  description?: string | null;
}

/**
 * Payload for `PATCH /api/v1/workspaces/:workspaceId`.
 */
export interface UpdateWorkspaceRequest {
  name?: string;
  slug?: string;
  description?: string | null;
}

/**
 * Payload for `POST /api/v1/workspaces/:workspaceId/members`.
 */
export interface AddWorkspaceMemberRequest {
  email: string;
  role?: WorkspaceRole;
}

/**
 * Payload for `PATCH /api/v1/workspaces/:workspaceId/members/:memberId`.
 */
export interface UpdateWorkspaceMemberRoleRequest {
  role: WorkspaceRole;
}

/**
 * Response contract for `DELETE /api/v1/workspaces/:workspaceId`.
 */
export interface DeleteWorkspaceResponse {
  deleted: boolean;
}

/**
 * Response contract for `DELETE /api/v1/workspaces/:workspaceId/members/:memberId`.
 */
export interface RemoveWorkspaceMemberResponse {
  removed: boolean;
}
