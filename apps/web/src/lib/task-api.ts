import type {
  ArchiveTaskResponse,
  CreateSubtaskRequest,
  CreateTaskCommentRequest,
  CreateTaskRequest,
  DeleteSubtaskResponse,
  DeleteTaskCommentResponse,
  DeleteTaskResponse,
  ListTasksQuery,
  MoveTaskRequest,
  MoveTaskResponse,
  PaginatedTasksResponse,
  Subtask,
  TaskActivity,
  TaskAnalyticsQuery,
  TaskAnalyticsResponse,
  TaskComment,
  TaskDetail,
  TaskSummary,
  UpdateSubtaskRequest,
  UpdateTaskCommentRequest,
  UpdateTaskRequest,
} from '@cadence/shared-types';
import { apiClient } from './api-client';

export const taskApi = {
  listTasks(workspaceId: string, query?: ListTasksQuery): Promise<PaginatedTasksResponse> {
    return apiClient.get<PaginatedTasksResponse>(`/workspaces/${workspaceId}/tasks`, {
      query: query
        ? {
            page: query.page,
            limit: query.limit,
            search: query.search || undefined,
            status: query.status?.length ? query.status.join(',') : undefined,
            priority: query.priority?.length ? query.priority.join(',') : undefined,
            category: query.category?.length ? query.category.join(',') : undefined,
            tag: query.tag || undefined,
            assigneeId: query.assigneeId || undefined,
            sprintId: query.sprintId || undefined,
            includeArchived: query.includeArchived ? 'true' : undefined,
            sortBy: query.sortBy,
            sortOrder: query.sortOrder,
          }
        : undefined,
    });
  },

  getTask(workspaceId: string, taskId: string): Promise<TaskDetail> {
    return apiClient.get<TaskDetail>(`/workspaces/${workspaceId}/tasks/${taskId}`);
  },

  createTask(workspaceId: string, payload: CreateTaskRequest): Promise<TaskSummary> {
    return apiClient.post<TaskSummary>(`/workspaces/${workspaceId}/tasks`, payload);
  },

  updateTask(
    workspaceId: string,
    taskId: string,
    payload: UpdateTaskRequest,
  ): Promise<TaskSummary> {
    return apiClient.patch<TaskSummary>(`/workspaces/${workspaceId}/tasks/${taskId}`, payload);
  },

  moveTask(
    workspaceId: string,
    taskId: string,
    payload: MoveTaskRequest,
  ): Promise<MoveTaskResponse> {
    return apiClient.patch<MoveTaskResponse>(
      `/workspaces/${workspaceId}/tasks/${taskId}/move`,
      payload,
    );
  },

  archiveTask(workspaceId: string, taskId: string): Promise<ArchiveTaskResponse> {
    return apiClient.post<ArchiveTaskResponse>(
      `/workspaces/${workspaceId}/tasks/${taskId}/archive`,
      {},
    );
  },

  restoreTask(workspaceId: string, taskId: string): Promise<ArchiveTaskResponse> {
    return apiClient.post<ArchiveTaskResponse>(
      `/workspaces/${workspaceId}/tasks/${taskId}/restore`,
      {},
    );
  },

  deleteTask(workspaceId: string, taskId: string): Promise<DeleteTaskResponse> {
    return apiClient.delete<DeleteTaskResponse>(`/workspaces/${workspaceId}/tasks/${taskId}`);
  },

  addSubtask(workspaceId: string, taskId: string, payload: CreateSubtaskRequest): Promise<Subtask> {
    return apiClient.post<Subtask>(`/workspaces/${workspaceId}/tasks/${taskId}/subtasks`, payload);
  },

  updateSubtask(
    workspaceId: string,
    taskId: string,
    subtaskId: string,
    payload: UpdateSubtaskRequest,
  ): Promise<Subtask> {
    return apiClient.patch<Subtask>(
      `/workspaces/${workspaceId}/tasks/${taskId}/subtasks/${subtaskId}`,
      payload,
    );
  },

  deleteSubtask(
    workspaceId: string,
    taskId: string,
    subtaskId: string,
  ): Promise<DeleteSubtaskResponse> {
    return apiClient.delete<DeleteSubtaskResponse>(
      `/workspaces/${workspaceId}/tasks/${taskId}/subtasks/${subtaskId}`,
    );
  },

  addComment(
    workspaceId: string,
    taskId: string,
    payload: CreateTaskCommentRequest,
  ): Promise<TaskComment> {
    return apiClient.post<TaskComment>(
      `/workspaces/${workspaceId}/tasks/${taskId}/comments`,
      payload,
    );
  },

  updateComment(
    workspaceId: string,
    taskId: string,
    commentId: string,
    payload: UpdateTaskCommentRequest,
  ): Promise<TaskComment> {
    return apiClient.patch<TaskComment>(
      `/workspaces/${workspaceId}/tasks/${taskId}/comments/${commentId}`,
      payload,
    );
  },

  deleteComment(
    workspaceId: string,
    taskId: string,
    commentId: string,
  ): Promise<DeleteTaskCommentResponse> {
    return apiClient.delete<DeleteTaskCommentResponse>(
      `/workspaces/${workspaceId}/tasks/${taskId}/comments/${commentId}`,
    );
  },

  listActivities(workspaceId: string, taskId: string): Promise<TaskActivity[]> {
    return apiClient.get<TaskActivity[]>(`/workspaces/${workspaceId}/tasks/${taskId}/activities`);
  },

  getAnalytics(workspaceId: string, query?: TaskAnalyticsQuery): Promise<TaskAnalyticsResponse> {
    return apiClient.get<TaskAnalyticsResponse>(`/workspaces/${workspaceId}/tasks/analytics`, {
      query: query
        ? {
            sprintId: query.sprintId || undefined,
            includeArchived: query.includeArchived ? 'true' : undefined,
          }
        : undefined,
    });
  },
};
