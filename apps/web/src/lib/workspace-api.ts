import type {
  AddWorkspaceMemberRequest,
  CreateWorkspaceRequest,
  DeleteWorkspaceResponse,
  RemoveWorkspaceMemberResponse,
  UpdateWorkspaceMemberRoleRequest,
  UpdateWorkspaceRequest,
  WorkspaceDetail,
  WorkspaceMemberProfile,
  WorkspaceSummary,
} from '@cadence/shared-types';
import { apiClient } from './api-client';

export const workspaceApi = {
  listWorkspaces(): Promise<WorkspaceSummary[]> {
    return apiClient.get<WorkspaceSummary[]>('/workspaces');
  },

  getWorkspace(workspaceId: string): Promise<WorkspaceDetail> {
    return apiClient.get<WorkspaceDetail>(`/workspaces/${workspaceId}`);
  },

  createWorkspace(payload: CreateWorkspaceRequest): Promise<WorkspaceDetail> {
    return apiClient.post<WorkspaceDetail>('/workspaces', payload);
  },

  updateWorkspace(workspaceId: string, payload: UpdateWorkspaceRequest): Promise<WorkspaceDetail> {
    return apiClient.patch<WorkspaceDetail>(`/workspaces/${workspaceId}`, payload);
  },

  deleteWorkspace(workspaceId: string): Promise<DeleteWorkspaceResponse> {
    return apiClient.delete<DeleteWorkspaceResponse>(`/workspaces/${workspaceId}`);
  },

  listMembers(workspaceId: string): Promise<WorkspaceMemberProfile[]> {
    return apiClient.get<WorkspaceMemberProfile[]>(`/workspaces/${workspaceId}/members`);
  },

  addMember(
    workspaceId: string,
    payload: AddWorkspaceMemberRequest,
  ): Promise<WorkspaceMemberProfile> {
    return apiClient.post<WorkspaceMemberProfile>(`/workspaces/${workspaceId}/members`, payload);
  },

  updateMemberRole(
    workspaceId: string,
    memberId: string,
    payload: UpdateWorkspaceMemberRoleRequest,
  ): Promise<WorkspaceMemberProfile> {
    return apiClient.patch<WorkspaceMemberProfile>(
      `/workspaces/${workspaceId}/members/${memberId}`,
      payload,
    );
  },

  removeMember(workspaceId: string, memberId: string): Promise<RemoveWorkspaceMemberResponse> {
    return apiClient.delete<RemoveWorkspaceMemberResponse>(
      `/workspaces/${workspaceId}/members/${memberId}`,
    );
  },
};
