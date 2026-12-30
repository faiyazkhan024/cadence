import type { SprintSummary } from '@cadence/shared-types';
import type { Sprint } from '@prisma/client';

export interface SprintTaskCounts {
  totalTasks: number;
  completedTasks: number;
  incompleteTasks: number;
}

export function toSprintSummary(
  sprint: Sprint,
  counts: SprintTaskCounts = { totalTasks: 0, completedTasks: 0, incompleteTasks: 0 },
): SprintSummary {
  return {
    id: sprint.id,
    workspaceId: sprint.workspaceId,
    name: sprint.name,
    goal: sprint.goal,
    status: sprint.status,
    startDate: sprint.startDate ? sprint.startDate.toISOString() : null,
    endDate: sprint.endDate ? sprint.endDate.toISOString() : null,
    completedAt: sprint.completedAt ? sprint.completedAt.toISOString() : null,
    totalTasks: counts.totalTasks,
    completedTasks: counts.completedTasks,
    incompleteTasks: counts.incompleteTasks,
    createdAt: sprint.createdAt.toISOString(),
    updatedAt: sprint.updatedAt.toISOString(),
  };
}
