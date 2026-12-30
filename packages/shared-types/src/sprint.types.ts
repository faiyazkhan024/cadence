/**
 * Supported sprint lifecycle states matching Prisma `SprintStatus`.
 */
export const SPRINT_STATUSES = ['planned', 'active', 'completed'] as const;

export type SprintStatus = (typeof SPRINT_STATUSES)[number];

/**
 * Runtime status constants for sprint lifecycle checks and UI badges.
 */
export const SPRINT_STATUS = {
  PLANNED: 'planned',
  ACTIVE: 'active',
  COMPLETED: 'completed',
} as const satisfies Record<string, SprintStatus>;

/**
 * Core sprint entity contract matching Prisma `Sprint`.
 */
export interface Sprint {
  id: string;
  workspaceId: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  startDate: string | null;
  endDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Sprint representation enriched with task completion counters for boards and lists.
 */
export interface SprintSummary extends Sprint {
  totalTasks: number;
  completedTasks: number;
  incompleteTasks: number;
}

/**
 * Optional query filters for `GET /api/v1/workspaces/:workspaceId/sprints`.
 */
export interface ListSprintsQuery {
  status?: SprintStatus;
}

/**
 * Payload for `POST /api/v1/workspaces/:workspaceId/sprints`.
 */
export interface CreateSprintRequest {
  name: string;
  goal?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}

/**
 * Payload for `PATCH /api/v1/workspaces/:workspaceId/sprints/:sprintId`.
 */
export interface UpdateSprintRequest {
  name?: string;
  goal?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}

/**
 * Payload for `POST /api/v1/workspaces/:workspaceId/sprints/:sprintId/complete`.
 */
export interface CompleteSprintRequest {
  /** Target planned sprint ID for unfinished tasks; omit or pass `null` to roll back to Backlog. */
  targetSprintId?: string | null;
}

/**
 * Response contract for `POST /api/v1/workspaces/:workspaceId/sprints/:sprintId/complete`.
 */
export interface CompleteSprintResponse {
  sprint: SprintSummary;
  rolledOverTaskCount: number;
  targetSprintId: string | null;
}

/**
 * Response contract for `DELETE /api/v1/workspaces/:workspaceId/sprints/:sprintId`.
 */
export interface DeleteSprintResponse {
  deleted: boolean;
}
