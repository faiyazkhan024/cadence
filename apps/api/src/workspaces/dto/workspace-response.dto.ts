import {
  WORKSPACE_ROLES,
  type DeleteWorkspaceResponse,
  type RemoveWorkspaceMemberResponse,
  type UserSummary,
  type WorkspaceDetail,
  type WorkspaceMemberProfile,
  type WorkspaceRole,
  type WorkspaceSummary,
} from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';

export class UserSummaryDto implements UserSummary {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'alice@cadence.dev' })
  email!: string;

  @ApiProperty({ example: 'Alice Johnson' })
  name!: string;

  @ApiProperty({ type: String, nullable: true, example: null })
  avatarUrl!: string | null;
}

export class WorkspaceMemberProfileDto implements WorkspaceMemberProfile {
  @ApiProperty({ example: '660e8400-e29b-41d4-a716-446655440001' })
  id!: string;

  @ApiProperty({ example: '770e8400-e29b-41d4-a716-446655440002' })
  workspaceId!: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  userId!: string;

  @ApiProperty({ enum: WORKSPACE_ROLES, example: 'admin' })
  role!: WorkspaceRole;

  @ApiProperty({ type: UserSummaryDto })
  user!: UserSummaryDto;

  @ApiProperty({ example: '2026-12-24T18:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-12-24T18:00:00.000Z' })
  updatedAt!: string;
}

export class WorkspaceSummaryDto implements WorkspaceSummary {
  @ApiProperty({ example: '770e8400-e29b-41d4-a716-446655440002' })
  id!: string;

  @ApiProperty({ example: 'Core Platform' })
  name!: string;

  @ApiProperty({ example: 'core-platform' })
  slug!: string;

  @ApiProperty({ type: String, nullable: true, example: 'Engineering tasks and sprints' })
  description!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '550e8400-e29b-41d4-a716-446655440000' })
  createdById!: string | null;

  @ApiProperty({ enum: WORKSPACE_ROLES, example: 'admin' })
  role!: WorkspaceRole;

  @ApiProperty({ example: 4 })
  memberCount!: number;

  @ApiProperty({ example: '2026-12-24T18:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-12-24T18:00:00.000Z' })
  updatedAt!: string;
}

export class WorkspaceDetailDto extends WorkspaceSummaryDto implements WorkspaceDetail {
  @ApiProperty({ type: [WorkspaceMemberProfileDto] })
  members!: WorkspaceMemberProfileDto[];
}

export class DeleteWorkspaceResponseDto implements DeleteWorkspaceResponse {
  @ApiProperty({ example: true })
  deleted!: boolean;
}

export class RemoveWorkspaceMemberResponseDto implements RemoveWorkspaceMemberResponse {
  @ApiProperty({ example: true })
  removed!: boolean;
}
