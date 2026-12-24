import {
  WORKSPACE_ROLE,
  type AuthenticatedUser,
  type DeleteWorkspaceResponse,
  type RemoveWorkspaceMemberResponse,
  type WorkspaceDetail,
  type WorkspaceMemberProfile,
  type WorkspaceSummary,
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
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentWorkspaceMember,
  type ActiveWorkspaceMembership,
} from './decorators/current-workspace-member.decorator';
import { WorkspaceRoles } from './decorators/workspace-roles.decorator';
import { AddWorkspaceMemberDto } from './dto/add-workspace-member.dto';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceMemberRoleDto } from './dto/update-workspace-member-role.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import {
  DeleteWorkspaceResponseDto,
  RemoveWorkspaceMemberResponseDto,
  WorkspaceDetailDto,
  WorkspaceMemberProfileDto,
  WorkspaceSummaryDto,
} from './dto/workspace-response.dto';
import { WorkspaceRoleGuard } from './guards/workspace-role.guard';
import { WorkspacesService } from './workspaces.service';

@ApiTags('Workspaces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Get()
  @ApiOperation({ summary: 'List workspaces the authenticated user belongs to' })
  @ApiOkResponse({
    description: 'Accessible workspaces for the current user',
    type: [WorkspaceSummaryDto],
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  async list(@CurrentUser() user: AuthenticatedUser): Promise<WorkspaceSummary[]> {
    return this.workspacesService.listForUser(user.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new workspace and assign creator as admin' })
  @ApiCreatedResponse({
    description: 'Workspace created',
    type: WorkspaceDetailDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiConflictResponse({ description: 'Workspace slug already exists' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWorkspaceDto,
  ): Promise<WorkspaceDetail> {
    return this.workspacesService.create(user.id, dto);
  }

  @Get(':workspaceId')
  @UseGuards(WorkspaceRoleGuard)
  @ApiOperation({ summary: 'Get workspace details and members' })
  @ApiOkResponse({
    description: 'Workspace detail with member list',
    type: WorkspaceDetailDto,
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  async getOne(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @CurrentWorkspaceMember() membership: ActiveWorkspaceMembership,
  ): Promise<WorkspaceDetail> {
    return this.workspacesService.getById(workspaceId, membership.role);
  }

  @Patch(':workspaceId')
  @UseGuards(WorkspaceRoleGuard)
  @WorkspaceRoles(WORKSPACE_ROLE.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update workspace name, slug, or description (admin only)' })
  @ApiOkResponse({
    description: 'Updated workspace detail',
    type: WorkspaceDetailDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiConflictResponse({ description: 'Workspace slug already exists' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  async update(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @CurrentWorkspaceMember() membership: ActiveWorkspaceMembership,
    @Body() dto: UpdateWorkspaceDto,
  ): Promise<WorkspaceDetail> {
    return this.workspacesService.update(workspaceId, membership.role, dto);
  }

  @Delete(':workspaceId')
  @UseGuards(WorkspaceRoleGuard)
  @WorkspaceRoles(WORKSPACE_ROLE.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a workspace (admin only)' })
  @ApiOkResponse({
    description: 'Workspace deleted',
    type: DeleteWorkspaceResponseDto,
  })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  async remove(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
  ): Promise<DeleteWorkspaceResponse> {
    return this.workspacesService.remove(workspaceId);
  }

  @Get(':workspaceId/members')
  @UseGuards(WorkspaceRoleGuard)
  @ApiOperation({ summary: 'List members of a workspace' })
  @ApiOkResponse({
    description: 'Workspace members',
    type: [WorkspaceMemberProfileDto],
  })
  @ApiForbiddenResponse({ description: 'Not a member of this workspace' })
  @ApiNotFoundResponse({ description: 'Workspace not found' })
  async listMembers(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
  ): Promise<WorkspaceMemberProfile[]> {
    return this.workspacesService.listMembers(workspaceId);
  }

  @Post(':workspaceId/members')
  @UseGuards(WorkspaceRoleGuard)
  @WorkspaceRoles(WORKSPACE_ROLE.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Add an existing user to the workspace by email (admin only)' })
  @ApiCreatedResponse({
    description: 'Member added to workspace',
    type: WorkspaceMemberProfileDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error' })
  @ApiConflictResponse({ description: 'User is already a workspace member' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'Workspace or target user not found' })
  async addMember(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Body() dto: AddWorkspaceMemberDto,
  ): Promise<WorkspaceMemberProfile> {
    return this.workspacesService.addMember(workspaceId, dto);
  }

  @Patch(':workspaceId/members/:memberId')
  @UseGuards(WorkspaceRoleGuard)
  @WorkspaceRoles(WORKSPACE_ROLE.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Update a workspace member role (admin only)' })
  @ApiOkResponse({
    description: 'Member role updated',
    type: WorkspaceMemberProfileDto,
  })
  @ApiBadRequestResponse({ description: 'Validation error or cannot demote last admin' })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  @ApiNotFoundResponse({ description: 'Workspace or member not found' })
  async updateMemberRole(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @Body() dto: UpdateWorkspaceMemberRoleDto,
  ): Promise<WorkspaceMemberProfile> {
    return this.workspacesService.updateMemberRole(workspaceId, memberId, dto);
  }

  @Delete(':workspaceId/members/:memberId')
  @UseGuards(WorkspaceRoleGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remove a member from the workspace (admins remove any; members can remove self)',
  })
  @ApiOkResponse({
    description: 'Member removed from workspace',
    type: RemoveWorkspaceMemberResponseDto,
  })
  @ApiBadRequestResponse({ description: 'Cannot remove the last workspace admin' })
  @ApiForbiddenResponse({ description: 'Only admins can remove other members' })
  @ApiNotFoundResponse({ description: 'Workspace or member not found' })
  async removeMember(
    @Param('workspaceId', new ParseUUIDPipe()) workspaceId: string,
    @Param('memberId', new ParseUUIDPipe()) memberId: string,
    @CurrentWorkspaceMember() membership: ActiveWorkspaceMembership,
  ): Promise<RemoveWorkspaceMemberResponse> {
    return this.workspacesService.removeMember(workspaceId, memberId, membership);
  }
}
