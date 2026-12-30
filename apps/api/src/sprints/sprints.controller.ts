import type {
  CompleteSprintResponse,
  DeleteSprintResponse,
  SprintSummary,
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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WorkspaceRoleGuard } from '../workspaces/guards/workspace-role.guard';
import { CompleteSprintDto } from './dto/complete-sprint.dto';
import { CreateSprintDto } from './dto/create-sprint.dto';
import { ListSprintsQueryDto } from './dto/list-sprints-query.dto';
import {
  CompleteSprintResponseDto,
  DeleteSprintResponseDto,
  SprintSummaryDto,
} from './dto/sprint-response.dto';
import { UpdateSprintDto } from './dto/update-sprint.dto';
import { SprintsService } from './sprints.service';

@ApiTags('Sprints')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, WorkspaceRoleGuard)
@Controller('workspaces/:workspaceId/sprints')
export class SprintsController {
  constructor(private readonly sprintsService: SprintsService) {}

  @Get()
  @ApiOperation({ summary: 'List sprints in a workspace (optionally filtered by status)' })
  @ApiOkResponse({
    description: 'Workspace sprints ordered with active first, then planned, then completed',
    type: [SprintSummaryDto],
  })
  @ApiBadRequestResponse({ description: 'Invalid workspaceId or status filter' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  async list(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Query() query: ListSprintsQueryDto,
  ): Promise<SprintSummary[]> {
    return this.sprintsService.list(workspaceId, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new planned sprint in a workspace' })
  @ApiCreatedResponse({
    description: 'Sprint created in planned status',
    type: SprintSummaryDto,
  })
  @ApiBadRequestResponse({ description: 'Validation or date-range error' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  async create(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Body() dto: CreateSprintDto,
  ): Promise<SprintSummary> {
    return this.sprintsService.create(workspaceId, dto);
  }

  @Get(':sprintId')
  @ApiOperation({ summary: 'Get a single sprint within a workspace' })
  @ApiOkResponse({
    description: 'Sprint summary',
    type: SprintSummaryDto,
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or sprint not found' })
  async getOne(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('sprintId', new ParseUUIDPipe()) sprintId: string,
  ): Promise<SprintSummary> {
    return this.sprintsService.getById(workspaceId, sprintId);
  }

  @Patch(':sprintId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a planned or active sprint' })
  @ApiOkResponse({
    description: 'Updated sprint summary',
    type: SprintSummaryDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation error, invalid date range, or completed sprint edit attempt',
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or sprint not found' })
  async update(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('sprintId', new ParseUUIDPipe()) sprintId: string,
    @Body() dto: UpdateSprintDto,
  ): Promise<SprintSummary> {
    return this.sprintsService.update(workspaceId, sprintId, dto);
  }

  @Delete(':sprintId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a planned or completed sprint' })
  @ApiOkResponse({
    description: 'Sprint deleted',
    type: DeleteSprintResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Cannot delete an active sprint' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or sprint not found' })
  async remove(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('sprintId', new ParseUUIDPipe()) sprintId: string,
  ): Promise<DeleteSprintResponse> {
    return this.sprintsService.remove(workspaceId, sprintId);
  }

  @Post(':sprintId/activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate a planned sprint (one active sprint per workspace)' })
  @ApiOkResponse({
    description: 'Sprint activated',
    type: SprintSummaryDto,
  })
  @ApiBadRequestResponse({ description: 'Only planned sprints can be activated' })
  @ApiConflictResponse({ description: 'Another sprint is already active in this workspace' })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace or sprint not found' })
  async activate(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('sprintId', new ParseUUIDPipe()) sprintId: string,
  ): Promise<SprintSummary> {
    return this.sprintsService.activate(workspaceId, sprintId);
  }

  @Post(':sprintId/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Complete an active sprint and roll over unfinished tasks to Backlog or a planned sprint',
  })
  @ApiOkResponse({
    description: 'Sprint completed with rollover summary',
    type: CompleteSprintResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Only active sprints can be completed or invalid rollover target',
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace, sprint, or rollover target sprint not found' })
  async complete(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('sprintId', new ParseUUIDPipe()) sprintId: string,
    @Body() dto: CompleteSprintDto,
  ): Promise<CompleteSprintResponse> {
    return this.sprintsService.complete(workspaceId, sprintId, dto);
  }
}
