import type { UserSummary } from './auth.types';
import type { PaginatedResponse, SortOrder } from './common.types';
import type { SprintStatus } from './sprint.types';

/**
 * Supported task workflow statuses matching Prisma `TaskStatus`.
 */
export const TASK_STATUSES = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'completed',
  'cancelled',
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

/**
 * Runtime status constants for task Kanban columns and lifecycle transitions.
 */
export const TASK_STATUS = {
  BACKLOG: 'backlog',
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  IN_REVIEW: 'in_review',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
} as const satisfies Record<string, TaskStatus>;

/**
 * Supported task priority levels matching Prisma `TaskPriority`.
 */
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;

export type TaskPriority = (typeof TASK_PRIORITIES)[number];

/**
 * Runtime priority constants for task sorting, badges, and filters.
 */
export const TASK_PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const satisfies Record<string, TaskPriority>;

/**
 * Supported engineering task categories matching Prisma `TaskCategory`.
 */
export const TASK_CATEGORIES = ['feature', 'bug', 'improvement', 'chore', 'docs'] as const;

export type TaskCategory = (typeof TASK_CATEGORIES)[number];

/**
 * Runtime category constants for task classification and analytics breakdowns.
 */
export const TASK_CATEGORY = {
  FEATURE: 'feature',
  BUG: 'bug',
  IMPROVEMENT: 'improvement',
  CHORE: 'chore',
  DOCS: 'docs',
} as const satisfies Record<string, TaskCategory>;

/**
 * Supported task timeline audit actions matching Prisma `TaskActivityAction`.
 */
export const TASK_ACTIVITY_ACTIONS = [
  'created',
  'updated',
  'status_changed',
  'priority_changed',
  'assignee_changed',
  'sprint_changed',
  'archived',
  'restored',
  'deleted',
  'subtask_added',
  'subtask_completed',
  'subtask_reopened',
  'subtask_deleted',
  'comment_added',
  'comment_updated',
  'comment_deleted',
] as const;

export type TaskActivityAction = (typeof TASK_ACTIVITY_ACTIONS)[number];

/**
 * Runtime constants for task activity logging.
 */
export const TASK_ACTIVITY_ACTION = {
  CREATED: 'created',
  UPDATED: 'updated',
  STATUS_CHANGED: 'status_changed',
  PRIORITY_CHANGED: 'priority_changed',
  ASSIGNEE_CHANGED: 'assignee_changed',
  SPRINT_CHANGED: 'sprint_changed',
  ARCHIVED: 'archived',
  RESTORED: 'restored',
  DELETED: 'deleted',
  SUBTASK_ADDED: 'subtask_added',
  SUBTASK_COMPLETED: 'subtask_completed',
  SUBTASK_REOPENED: 'subtask_reopened',
  SUBTASK_DELETED: 'subtask_deleted',
  COMMENT_ADDED: 'comment_added',
  COMMENT_UPDATED: 'comment_updated',
  COMMENT_DELETED: 'comment_deleted',
} as const satisfies Record<string, TaskActivityAction>;

/**
 * Supported sort fields for `GET /api/v1/workspaces/:workspaceId/tasks`.
 */
export const TASK_SORT_FIELDS = [
  'createdAt',
  'dueDate',
  'priority',
  'status',
  'title',
  'estimatedHours',
  'actualHours',
  'position',
] as const;

export type TaskSortField = (typeof TASK_SORT_FIELDS)[number];

/**
 * Runtime constants for task query sorting.
 */
export const TASK_SORT_FIELD = {
  CREATED_AT: 'createdAt',
  DUE_DATE: 'dueDate',
  PRIORITY: 'priority',
  STATUS: 'status',
  TITLE: 'title',
  ESTIMATED_HOURS: 'estimatedHours',
  ACTUAL_HOURS: 'actualHours',
  POSITION: 'position',
} as const satisfies Record<string, TaskSortField>;

/**
 * Sentinel filter tokens for unassigned sprint/assignee filtering.
 */
export const TASK_FILTER_TOKENS = {
  BACKLOG_SPRINT: 'backlog',
  UNASSIGNED_USER: 'unassigned',
} as const;

/**
 * Default pagination and sort settings for task list queries.
 */
export const TASK_QUERY_DEFAULTS = {
  page: 1,
  limit: 20,
  maxLimit: 100,
  sortBy: TASK_SORT_FIELD.CREATED_AT,
  sortOrder: 'desc' as SortOrder,
} as const;

/**
 * Core task entity contract matching Prisma `Task`.
 */
export interface Task {
  id: string;
  workspaceId: string;
  sprintId: string | null;
  assigneeId: string | null;
  reporterId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  tags: string[];
  estimatedHours: number | null;
  actualHours: number | null;
  dueDate: string | null;
  completedAt: string | null;
  position: number;
  isArchived: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Lightweight sprint summary attached to task cards and table rows.
 */
export interface TaskSprintSummary {
  id: string;
  name: string;
  status: SprintStatus;
}

/**
 * Task list/board item enriched with assignee, reporter, sprint summary, and child counts.
 */
export interface TaskSummary extends Task {
  assignee: UserSummary | null;
  reporter: UserSummary | null;
  sprint: TaskSprintSummary | null;
  subtaskCount: number;
  completedSubtaskCount: number;
  commentCount: number;
}

/**
 * Inline checklist item belonging to a task.
 */
export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Discussion comment attached to a task.
 */
export interface TaskComment {
  id: string;
  taskId: string;
  authorId: string | null;
  author: UserSummary | null;
  body: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Immutable audit log entry recording changes on a task.
 */
export interface TaskActivity {
  id: string;
  taskId: string;
  actorId: string | null;
  actor: UserSummary | null;
  action: TaskActivityAction;
  field: string | null;
  oldValue: string | null;
  newValue: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

/**
 * Full task detail contract rendered inside the task detail drawer.
 */
export interface TaskDetail extends TaskSummary {
  subtasks: Subtask[];
  comments: TaskComment[];
  activities: TaskActivity[];
}

/**
 * Query parameters supported by `GET /api/v1/workspaces/:workspaceId/tasks`.
 */
export interface ListTasksQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: TaskStatus[];
  priority?: TaskPriority[];
  category?: TaskCategory[];
  tag?: string;
  assigneeId?: string;
  sprintId?: string;
  includeArchived?: boolean;
  sortBy?: TaskSortField;
  sortOrder?: SortOrder;
}

/**
 * Paginated task list response payload.
 */
export type PaginatedTasksResponse = PaginatedResponse<TaskSummary>;

/**
 * Payload for `POST /api/v1/workspaces/:workspaceId/tasks`.
 */
export interface CreateTaskRequest {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  category?: TaskCategory;
  tags?: string[];
  sprintId?: string | null;
  assigneeId?: string | null;
  estimatedHours?: number | null;
  actualHours?: number | null;
  dueDate?: string | null;
  position?: number;
}

/**
 * Payload for `PATCH /api/v1/workspaces/:workspaceId/tasks/:taskId`.
 */
export interface UpdateTaskRequest {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  category?: TaskCategory;
  tags?: string[];
  sprintId?: string | null;
  assigneeId?: string | null;
  estimatedHours?: number | null;
  actualHours?: number | null;
  dueDate?: string | null;
  position?: number;
}

/**
 * Response contract for task archive / restore operations.
 */
export interface ArchiveTaskResponse {
  task: TaskSummary;
}

/**
 * Response contract for `DELETE /api/v1/workspaces/:workspaceId/tasks/:taskId` (soft-delete).
 */
export interface DeleteTaskResponse {
  deleted: boolean;
}

/**
 * Payload for `POST /api/v1/workspaces/:workspaceId/tasks/:taskId/subtasks`.
 */
export interface CreateSubtaskRequest {
  title: string;
  position?: number;
}

/**
 * Payload for `PATCH /api/v1/workspaces/:workspaceId/tasks/:taskId/subtasks/:subtaskId`.
 */
export interface UpdateSubtaskRequest {
  title?: string;
  isCompleted?: boolean;
  position?: number;
}

/**
 * Response contract for `DELETE /api/v1/workspaces/:workspaceId/tasks/:taskId/subtasks/:subtaskId`.
 */
export interface DeleteSubtaskResponse {
  deleted: boolean;
}

/**
 * Payload for `POST /api/v1/workspaces/:workspaceId/tasks/:taskId/comments`.
 */
export interface CreateTaskCommentRequest {
  body: string;
}

/**
 * Payload for `PATCH /api/v1/workspaces/:workspaceId/tasks/:taskId/comments/:commentId`.
 */
export interface UpdateTaskCommentRequest {
  body: string;
}

/**
 * Response contract for `DELETE /api/v1/workspaces/:workspaceId/tasks/:taskId/comments/:commentId`.
 */
export interface DeleteTaskCommentResponse {
  deleted: boolean;
}

/**
 * Payload for `PATCH /api/v1/workspaces/:workspaceId/tasks/:taskId/move`.
 */
export interface MoveTaskRequest {
  status: TaskStatus;
  position: number;
  sprintId?: string | null;
}

/**
 * Normalized position entry returned for every task in the affected target Kanban column.
 */
export interface MovedTaskPosition {
  id: string;
  status: TaskStatus;
  position: number;
}

/**
 * Response contract for `PATCH /api/v1/workspaces/:workspaceId/tasks/:taskId/move`.
 */
export interface MoveTaskResponse {
  task: TaskSummary;
  columnTasks: MovedTaskPosition[];
}

/**
 * Query parameters for `GET /api/v1/workspaces/:workspaceId/tasks/analytics`.
 */
export interface TaskAnalyticsQuery {
  sprintId?: string;
  includeArchived?: boolean;
}

/**
 * High-level KPI metrics for workspace or sprint analytics.
 */
export interface TaskAnalyticsKpis {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionRate: number;
  totalEstimatedHours: number;
  totalActualHours: number;
  completedEstimatedHours: number;
  completedActualHours: number;
}

export interface StatusBreakdownItem {
  status: TaskStatus;
  count: number;
}

export interface PriorityBreakdownItem {
  priority: TaskPriority;
  count: number;
}

export interface CategoryBreakdownItem {
  category: TaskCategory;
  count: number;
}

export interface SprintVelocityItem {
  sprintId: string;
  name: string;
  status: SprintStatus;
  startDate: string | null;
  endDate: string | null;
  completedAt: string | null;
  totalTasks: number;
  completedTasks: number;
  estimatedHours: number;
  actualHours: number;
}

export interface BurndownPoint {
  date: string;
  idealRemainingTasks: number;
  actualRemainingTasks: number | null;
  idealRemainingHours: number;
  actualRemainingHours: number | null;
}

export interface SprintBurndown {
  sprintId: string;
  sprintName: string;
  sprintStatus: SprintStatus;
  startDate: string;
  endDate: string;
  totalTasks: number;
  totalEstimatedHours: number;
  points: BurndownPoint[];
}

/**
 * Response contract for `GET /api/v1/workspaces/:workspaceId/tasks/analytics`.
 */
export interface TaskAnalyticsResponse {
  scope: {
    workspaceId: string;
    sprintId: string | null;
    includeArchived: boolean;
  };
  kpis: TaskAnalyticsKpis;
  byStatus: StatusBreakdownItem[];
  byPriority: PriorityBreakdownItem[];
  byCategory: CategoryBreakdownItem[];
  sprintVelocity: SprintVelocityItem[];
  burndown: SprintBurndown | null;
}
