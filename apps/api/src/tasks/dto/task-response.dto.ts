import {
  SPRINT_STATUSES,
  TASK_ACTIVITY_ACTIONS,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type ArchiveTaskResponse,
  type DeleteSubtaskResponse,
  type DeleteTaskCommentResponse,
  type DeleteTaskResponse,
  type MovedTaskPosition,
  type MoveTaskResponse,
  type PaginatedTasksResponse,
  type PaginationMeta,
  type SprintStatus,
  type Subtask,
  type TaskActivity,
  type TaskActivityAction,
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
