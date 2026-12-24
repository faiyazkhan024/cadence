import type {
  WorkspaceDetail,
  WorkspaceMemberProfile,
  WorkspaceRole,
  WorkspaceSummary,
} from '@cadence/shared-types';
import type { User, Workspace, WorkspaceMember } from '@prisma/client';

export type WorkspaceMemberWithUser = WorkspaceMember & {
  user: Pick<User, 'id' | 'email' | 'name' | 'avatarUrl'>;
};

export type WorkspaceWithMembers = Workspace & {
  members: WorkspaceMemberWithUser[];
  _count?: { members: number };
};

export function toWorkspaceMemberProfile(member: WorkspaceMemberWithUser): WorkspaceMemberProfile {
  return {
    id: member.id,
    workspaceId: member.workspaceId,
    userId: member.userId,
    role: member.role,
    user: {
      id: member.user.id,
      email: member.user.email,
      name: member.user.name,
      avatarUrl: member.user.avatarUrl,
    },
    createdAt: member.createdAt.toISOString(),
    updatedAt: member.updatedAt.toISOString(),
  };
}

export function toWorkspaceSummary(
  workspace: Workspace & { _count: { members: number } },
  role: WorkspaceRole,
): WorkspaceSummary {
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description,
    createdById: workspace.createdById,
    role,
    memberCount: workspace._count.members,
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
  };
}

export function toWorkspaceDetail(
  workspace: WorkspaceWithMembers,
  currentUserRole: WorkspaceRole,
): WorkspaceDetail {
  const members = workspace.members.map(toWorkspaceMemberProfile);
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description,
    createdById: workspace.createdById,
    role: currentUserRole,
    memberCount: workspace._count?.members ?? members.length,
    members,
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
  };
}
