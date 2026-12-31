import {
  SPRINT_STATUSES,
  TASK_ACTIVITY_ACTIONS,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type ArchiveTaskResponse,
  type BurndownPoint,
  type CategoryBreakdownItem,
  type DeleteSubtaskResponse,
  type DeleteTaskCommentResponse,
  type DeleteTaskResponse,
  type MovedTaskPosition,
  type MoveTaskResponse,
  type PaginatedTasksResponse,
  type PaginationMeta,
  type PriorityBreakdownItem,
  type SprintBurndown,
  type SprintStatus,
  type SprintVelocityItem,
  type StatusBreakdownItem,
  type Subtask,
  type TaskActivity,
  type TaskActivityAction,
  type TaskAnalyticsKpis,
  type TaskAnalyticsResponse,
  type TaskCategory,
  type TaskComment,
  type TaskDetail,
  type TaskPriority,
  type TaskSprintSummary,
  type TaskStatus,
  type TaskSummary,
} from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';
import { UserSummaryDto } from '../../workspaces/dto/workspace-response.dto';

export class TaskSprintSummaryDto implements TaskSprintSummary {
  @ApiProperty({ example: '880e8400-e29b-41d4-a716-446655440003' })
  id!: string;

  @ApiProperty({ example: 'Sprint 14 — Checkout v2' })
  name!: string;

  @ApiProperty({ enum: SPRINT_STATUSES, example: 'active' })
  status!: SprintStatus;
}

export class TaskSummaryDto implements TaskSummary {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  workspaceId!: string;

  @ApiProperty({ type: String, nullable: true })
  sprintId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  assigneeId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  reporterId!: string | null;

  @ApiProperty()
  title!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ enum: TASK_STATUSES })
  status!: TaskStatus;

  @ApiProperty({ enum: TASK_PRIORITIES })
  priority!: TaskPriority;

  @ApiProperty({ enum: TASK_CATEGORIES })
  category!: TaskCategory;

  @ApiProperty({ type: [String] })
  tags!: string[];

  @ApiProperty({ type: Number, nullable: true })
  estimatedHours!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  actualHours!: number | null;

  @ApiProperty({ type: String, nullable: true })
  dueDate!: string | null;

  @ApiProperty({ type: String, nullable: true })
  completedAt!: string | null;

  @ApiProperty()
  position!: number;

  @ApiProperty()
  isArchived!: boolean;

  @ApiProperty({ type: String, nullable: true })
  deletedAt!: string | null;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;

  @ApiProperty({ type: UserSummaryDto, nullable: true })
  assignee!: UserSummaryDto | null;

  @ApiProperty({ type: UserSummaryDto, nullable: true })
  reporter!: UserSummaryDto | null;

  @ApiProperty({ type: TaskSprintSummaryDto, nullable: true })
  sprint!: TaskSprintSummaryDto | null;

  @ApiProperty()
  subtaskCount!: number;

  @ApiProperty()
  completedSubtaskCount!: number;

  @ApiProperty()
  commentCount!: number;
}

export class SubtaskDto implements Subtask {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  taskId!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  isCompleted!: boolean;

  @ApiProperty()
  position!: number;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class TaskCommentDto implements TaskComment {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  taskId!: string;

  @ApiProperty({ type: String, nullable: true })
  authorId!: string | null;

  @ApiProperty({ type: UserSummaryDto, nullable: true })
  author!: UserSummaryDto | null;

  @ApiProperty()
  body!: string;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class TaskActivityDto implements TaskActivity {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  taskId!: string;

  @ApiProperty({ type: String, nullable: true })
  actorId!: string | null;

  @ApiProperty({ type: UserSummaryDto, nullable: true })
  actor!: UserSummaryDto | null;

  @ApiProperty({ enum: TASK_ACTIVITY_ACTIONS })
  action!: TaskActivityAction;

  @ApiProperty({ type: String, nullable: true })
  field!: string | null;

  @ApiProperty({ type: String, nullable: true })
  oldValue!: string | null;

  @ApiProperty({ type: String, nullable: true })
  newValue!: string | null;

  @ApiProperty({ type: Object, nullable: true })
  metadata!: Record<string, unknown> | null;

  @ApiProperty()
  createdAt!: string;
}

export class TaskDetailDto extends TaskSummaryDto implements TaskDetail {
  @ApiProperty({ type: [SubtaskDto] })
  subtasks!: SubtaskDto[];

  @ApiProperty({ type: [TaskCommentDto] })
  comments!: TaskCommentDto[];

  @ApiProperty({ type: [TaskActivityDto] })
  activities!: TaskActivityDto[];
}

export class PaginationMetaDto implements PaginationMeta {
  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  totalPages!: number;

  @ApiProperty()
  hasNextPage!: boolean;

  @ApiProperty()
  hasPreviousPage!: boolean;
}

export class PaginatedTasksResponseDto implements PaginatedTasksResponse {
  @ApiProperty({ type: [TaskSummaryDto] })
  items!: TaskSummaryDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta!: PaginationMetaDto;
}

export class ArchiveTaskResponseDto implements ArchiveTaskResponse {
  @ApiProperty({ type: TaskSummaryDto })
  task!: TaskSummaryDto;
}

export class DeleteTaskResponseDto implements DeleteTaskResponse {
  @ApiProperty({ example: true })
  deleted!: boolean;
}

export class DeleteSubtaskResponseDto implements DeleteSubtaskResponse {
  @ApiProperty({ example: true })
  deleted!: boolean;
}

export class DeleteTaskCommentResponseDto implements DeleteTaskCommentResponse {
  @ApiProperty({ example: true })
  deleted!: boolean;
}

export class MovedTaskPositionDto implements MovedTaskPosition {
  @ApiProperty({ example: '990e8400-e29b-41d4-a716-446655440004' })
  id!: string;

  @ApiProperty({ enum: TASK_STATUSES, example: 'in_progress' })
  status!: TaskStatus;

  @ApiProperty({ example: 0 })
  position!: number;
}

export class MoveTaskResponseDto implements MoveTaskResponse {
  @ApiProperty({ type: TaskSummaryDto })
  task!: TaskSummaryDto;

  @ApiProperty({ type: [MovedTaskPositionDto] })
  columnTasks!: MovedTaskPositionDto[];
}

export class TaskAnalyticsScopeDto {
  @ApiProperty({ example: '660e8400-e29b-41d4-a716-446655440001' })
  workspaceId!: string;

  @ApiProperty({ type: String, nullable: true, example: null })
  sprintId!: string | null;

  @ApiProperty({ example: false })
  includeArchived!: boolean;
}

export class TaskAnalyticsKpisDto implements TaskAnalyticsKpis {
  @ApiProperty({ example: 24 })
  totalTasks!: number;

  @ApiProperty({ example: 15 })
  completedTasks!: number;

  @ApiProperty({ example: 4 })
  inProgressTasks!: number;

  @ApiProperty({ example: 2 })
  overdueTasks!: number;

  @ApiProperty({ example: 62.5 })
  completionRate!: number;

  @ApiProperty({ example: 84 })
  totalEstimatedHours!: number;

  @ApiProperty({ example: 61.5 })
  totalActualHours!: number;

  @ApiProperty({ example: 52 })
  completedEstimatedHours!: number;

  @ApiProperty({ example: 48.5 })
  completedActualHours!: number;
}

export class StatusBreakdownItemDto implements StatusBreakdownItem {
  @ApiProperty({ enum: TASK_STATUSES, example: 'in_progress' })
  status!: TaskStatus;

  @ApiProperty({ example: 4 })
  count!: number;
}

export class PriorityBreakdownItemDto implements PriorityBreakdownItem {
  @ApiProperty({ enum: TASK_PRIORITIES, example: 'high' })
  priority!: TaskPriority;

  @ApiProperty({ example: 7 })
  count!: number;
}

export class CategoryBreakdownItemDto implements CategoryBreakdownItem {
  @ApiProperty({ enum: TASK_CATEGORIES, example: 'feature' })
  category!: TaskCategory;

  @ApiProperty({ example: 10 })
  count!: number;
}

export class SprintVelocityItemDto implements SprintVelocityItem {
  @ApiProperty({ example: '880e8400-e29b-41d4-a716-446655440003' })
  sprintId!: string;

  @ApiProperty({ example: 'Sprint 14' })
  name!: string;

  @ApiProperty({ enum: SPRINT_STATUSES, example: 'completed' })
  status!: SprintStatus;

  @ApiProperty({ type: String, nullable: true })
  startDate!: string | null;

  @ApiProperty({ type: String, nullable: true })
  endDate!: string | null;

  @ApiProperty({ type: String, nullable: true })
  completedAt!: string | null;

  @ApiProperty({ example: 12 })
  totalTasks!: number;

  @ApiProperty({ example: 10 })
  completedTasks!: number;

  @ApiProperty({ example: 44 })
  estimatedHours!: number;

  @ApiProperty({ example: 39.5 })
  actualHours!: number;
}

export class BurndownPointDto implements BurndownPoint {
  @ApiProperty({ example: '2026-12-20' })
  date!: string;

  @ApiProperty({ example: 10 })
  idealRemainingTasks!: number;

  @ApiProperty({ type: Number, nullable: true, example: 9 })
  actualRemainingTasks!: number | null;

  @ApiProperty({ example: 40 })
  idealRemainingHours!: number;

  @ApiProperty({ type: Number, nullable: true, example: 36 })
  actualRemainingHours!: number | null;
}

export class SprintBurndownDto implements SprintBurndown {
  @ApiProperty({ example: '880e8400-e29b-41d4-a716-446655440003' })
  sprintId!: string;

  @ApiProperty({ example: 'Sprint 14' })
  sprintName!: string;

  @ApiProperty({ enum: SPRINT_STATUSES, example: 'active' })
  sprintStatus!: SprintStatus;

  @ApiProperty({ example: '2026-12-15T00:00:00.000Z' })
  startDate!: string;

  @ApiProperty({ example: '2026-12-28T00:00:00.000Z' })
  endDate!: string;

  @ApiProperty({ example: 10 })
  totalTasks!: number;

  @ApiProperty({ example: 40 })
  totalEstimatedHours!: number;

  @ApiProperty({ type: [BurndownPointDto] })
  points!: BurndownPointDto[];
}

export class TaskAnalyticsResponseDto implements TaskAnalyticsResponse {
  @ApiProperty({ type: TaskAnalyticsScopeDto })
  scope!: TaskAnalyticsScopeDto;

  @ApiProperty({ type: TaskAnalyticsKpisDto })
  kpis!: TaskAnalyticsKpisDto;

  @ApiProperty({ type: [StatusBreakdownItemDto] })
  byStatus!: StatusBreakdownItemDto[];

  @ApiProperty({ type: [PriorityBreakdownItemDto] })
  byPriority!: PriorityBreakdownItemDto[];

  @ApiProperty({ type: [CategoryBreakdownItemDto] })
  byCategory!: CategoryBreakdownItemDto[];

  @ApiProperty({ type: [SprintVelocityItemDto] })
  sprintVelocity!: SprintVelocityItemDto[];

  @ApiProperty({ type: SprintBurndownDto, nullable: true })
  burndown!: SprintBurndownDto | null;
}
