import type {
  ArchiveTaskResponse,
  AuthenticatedUser,
  DeleteSubtaskResponse,
  DeleteTaskCommentResponse,
  DeleteTaskResponse,
  MoveTaskResponse,
  PaginatedTasksResponse,
  Subtask,
  TaskActivity,
  TaskAnalyticsResponse,
  TaskComment,
  TaskDetail,
  TaskSummary,
} from '@cadence/shared-types';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentWorkspaceMember,
  type ActiveWorkspaceMembership,
} from '../workspaces/decorators/current-workspace-member.decorator';
import { WorkspaceRoleGuard } from '../workspaces/guards/workspace-role.guard';
import { CreateSubtaskDto } from './dto/create-subtask.dto';
import { CreateTaskCommentDto } from './dto/create-task-comment.dto';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto';
import { MoveTaskDto } from './dto/move-task.dto';
import { TaskAnalyticsQueryDto } from './dto/task-analytics-query.dto';
import {
  ArchiveTaskResponseDto,
  DeleteSubtaskResponseDto,
  DeleteTaskCommentResponseDto,
  DeleteTaskResponseDto,
  MoveTaskResponseDto,
  PaginatedTasksResponseDto,
  SubtaskDto,
  TaskActivityDto,
  TaskAnalyticsResponseDto,
  TaskCommentDto,
  TaskDetailDto,
  TaskSummaryDto,
} from './dto/task-response.dto';
import { UpdateSubtaskDto } from './dto/update-subtask.dto';
import { UpdateTaskCommentDto } from './dto/update-task-comment.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @ApiOperation({
    summary: 'List workspace tasks with pagination, search, multi-filters, and sorting',
  })
  @ApiOkResponse({
    description: 'Paginated tasks matching query filters',
    type: PaginatedTasksResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  async list(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Query() query: ListTasksQueryDto,
  ): Promise<PaginatedTasksResponse> {
    return this.tasksService.list(workspaceId, query);
  }

  @Get('analytics')
  @ApiOperation({
    summary:
      'Compute workspace/sprint KPIs, status/priority/category breakdowns, sprint velocity, and burndown metrics',
  })
  @ApiOkResponse({
    description: 'Aggregated task & sprint analytics',
    type: TaskAnalyticsResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid query parameters or sprintId' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  async getAnalytics(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Query() query: TaskAnalyticsQueryDto,
  ): Promise<TaskAnalyticsResponse> {
    return this.tasksService.getAnalytics(workspaceId, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new task in a workspace' })
  @ApiCreatedResponse({
    description: 'Task created',
    type: TaskSummaryDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation error, invalid sprintId, or non-member assigneeId',
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  async create(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTaskDto,
  ): Promise<TaskSummary> {
    return this.tasksService.create(workspaceId, user.id, dto);
  }

  @Get(':taskId')
  @ApiOperation({ summary: 'Get task details including subtasks, comments, and activity timeline' })
  @ApiOkResponse({
    description: 'Full task detail',
    type: TaskDetailDto,
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async getOne(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
  ): Promise<TaskDetail> {
    return this.tasksService.getById(workspaceId, taskId);
  }

  @Patch(':taskId/move')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Move a task across Kanban columns or reorder within a column atomically',
  })
  @ApiOkResponse({
    description: 'Updated task and reindexed target column positions',
    type: MoveTaskResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error or invalid sprintId' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async move(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: MoveTaskDto,
  ): Promise<MoveTaskResponse> {
    return this.tasksService.moveTask(workspaceId, user.id, taskId, dto);
  }

  @Patch(':taskId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update task fields and record activity changes' })
  @ApiOkResponse({
    description: 'Updated task summary',
    type: TaskSummaryDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async update(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateTaskDto,
  ): Promise<TaskSummary> {
    return this.tasksService.update(workspaceId, user.id, taskId, dto);
  }

  @Post(':taskId/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a task' })
  @ApiOkResponse({
    description: 'Task archived',
    type: ArchiveTaskResponseDto,
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async archive(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ArchiveTaskResponse> {
    return this.tasksService.archive(workspaceId, user.id, taskId);
  }

  @Post(':taskId/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore an archived task' })
  @ApiOkResponse({
    description: 'Task restored from archive',
    type: ArchiveTaskResponseDto,
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async restore(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ArchiveTaskResponse> {
    return this.tasksService.restore(workspaceId, user.id, taskId);
  }

  @Delete(':taskId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete a task' })
  @ApiOkResponse({
    description: 'Task soft-deleted',
    type: DeleteTaskResponseDto,
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async remove(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DeleteTaskResponse> {
    return this.tasksService.remove(workspaceId, user.id, taskId);
  }

  @Post(':taskId/subtasks')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add an inline subtask to a task' })
  @ApiCreatedResponse({
    description: 'Subtask created',
    type: SubtaskDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async addSubtask(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSubtaskDto,
  ): Promise<Subtask> {
    return this.tasksService.addSubtask(workspaceId, user.id, taskId, dto);
  }

  @Patch(':taskId/subtasks/:subtaskId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update or toggle completion of a subtask' })
  @ApiOkResponse({
    description: 'Subtask updated',
    type: SubtaskDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace, task, or subtask not found' })
  async updateSubtask(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Param('subtaskId', new ParseUUIDPipe()) subtaskId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateSubtaskDto,
  ): Promise<Subtask> {
    return this.tasksService.updateSubtask(workspaceId, user.id, taskId, subtaskId, dto);
  }

  @Delete(':taskId/subtasks/:subtaskId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a subtask from a task' })
  @ApiOkResponse({
    description: 'Subtask deleted',
    type: DeleteSubtaskResponseDto,
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace, task, or subtask not found' })
  async removeSubtask(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Param('subtaskId', new ParseUUIDPipe()) subtaskId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DeleteSubtaskResponse> {
    return this.tasksService.removeSubtask(workspaceId, user.id, taskId, subtaskId);
  }

  @Post(':taskId/comments')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add a comment to a task' })
  @ApiCreatedResponse({
    description: 'Comment created',
    type: TaskCommentDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async addComment(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTaskCommentDto,
  ): Promise<TaskComment> {
    return this.tasksService.addComment(workspaceId, user.id, taskId, dto);
  }

  @Patch(':taskId/comments/:commentId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Edit your own comment on a task' })
  @ApiOkResponse({
    description: 'Comment updated',
    type: TaskCommentDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiForbiddenResponse({ description: 'Only the comment author can edit this comment' })
  @ApiNotFoundResponse({ description: 'Workspace, task, or comment not found' })
  async updateComment(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Param('commentId', new ParseUUIDPipe()) commentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateTaskCommentDto,
  ): Promise<TaskComment> {
    return this.tasksService.updateComment(workspaceId, user.id, taskId, commentId, dto);
  }

  @Delete(':taskId/comments/:commentId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a comment (author or workspace admin)' })
  @ApiOkResponse({
    description: 'Comment deleted',
    type: DeleteTaskCommentResponseDto,
  })
  @ApiForbiddenResponse({ description: 'Only comment author or workspace admin can delete' })
  @ApiNotFoundResponse({ description: 'Workspace, task, or comment not found' })
  async removeComment(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Param('commentId', new ParseUUIDPipe()) commentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentWorkspaceMember() membership: ActiveWorkspaceMembership,
  ): Promise<DeleteTaskCommentResponse> {
    return this.tasksService.removeComment(
      workspaceId,
      user.id,
      membership.role,
      taskId,
      commentId,
    );
  }

  @Get(':taskId/activities')
  @ApiOperation({ summary: 'List activity timeline entries for a task' })
  @ApiOkResponse({
    description: 'Task activity log ordered newest first',
    type: [TaskActivityDto],
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or task not found' })
  async listActivities(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
  ): Promise<TaskActivity[]> {
    return this.tasksService.listActivities(workspaceId, taskId);
  }
}
