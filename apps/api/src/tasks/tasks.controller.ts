import type {
  ArchiveTaskResponse,
  AuthenticatedUser,
  DeleteTaskResponse,
  PaginatedTasksResponse,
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
import { WorkspaceRoleGuard } from '../workspaces/guards/workspace-role.guard';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksQueryDto } from './dto/list-tasks-query.dto';
import {
  ArchiveTaskResponseDto,
  DeleteTaskResponseDto,
  PaginatedTasksResponseDto,
  TaskDetailDto,
  TaskSummaryDto,
} from './dto/task-response.dto';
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
}
