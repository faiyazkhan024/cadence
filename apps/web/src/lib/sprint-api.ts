import type {
  CompleteSprintRequest,
  CompleteSprintResponse,
  CreateSprintRequest,
  DeleteSprintResponse,
  ListSprintsQuery,
  SprintSummary,
  UpdateSprintRequest,
} from '@cadence/shared-types';
import { apiClient } from './api-client';

export const sprintApi = {
  listSprints(workspaceId: string, query?: ListSprintsQuery): Promise<SprintSummary[]> {
    return apiClient.get<SprintSummary[]>(`/workspaces/${workspaceId}/sprints`, {
      query: query?.status ? { status: query.status } : undefined,
    });
  },

  getSprint(workspaceId: string, sprintId: string): Promise<SprintSummary> {
    return apiClient.get<SprintSummary>(`/workspaces/${workspaceId}/sprints/${sprintId}`);
  },

  createSprint(workspaceId: string, payload: CreateSprintRequest): Promise<SprintSummary> {
    return apiClient.post<SprintSummary>(`/workspaces/${workspaceId}/sprints`, payload);
  },

  updateSprint(
    workspaceId: string,
    sprintId: string,
    payload: UpdateSprintRequest,
  ): Promise<SprintSummary> {
    return apiClient.patch<SprintSummary>(
      `/workspaces/${workspaceId}/sprints/${sprintId}`,
      payload,
    );
  },

  deleteSprint(workspaceId: string, sprintId: string): Promise<DeleteSprintResponse> {
    return apiClient.delete<DeleteSprintResponse>(`/workspaces/${workspaceId}/sprints/${sprintId}`);
  },

  activateSprint(workspaceId: string, sprintId: string): Promise<SprintSummary> {
    return apiClient.post<SprintSummary>(
      `/workspaces/${workspaceId}/sprints/${sprintId}/activate`,
      {},
    );
  },

  completeSprint(
    workspaceId: string,
    sprintId: string,
    payload: CompleteSprintRequest,
  ): Promise<CompleteSprintResponse> {
    return apiClient.post<CompleteSprintResponse>(
      `/workspaces/${workspaceId}/sprints/${sprintId}/complete`,
      payload,
    );
  },
};
