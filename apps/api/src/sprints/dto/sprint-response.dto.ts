import {
  SPRINT_STATUSES,
  type CompleteSprintResponse,
  type DeleteSprintResponse,
  type SprintStatus,
  type SprintSummary,
} from '@cadence/shared-types';
import { ApiProperty } from '@nestjs/swagger';

export class SprintSummaryDto implements SprintSummary {
  @ApiProperty({ example: '880e8400-e29b-41d4-a716-446655440003' })
  id!: string;

  @ApiProperty({ example: '770e8400-e29b-41d4-a716-446655440002' })
  workspaceId!: string;

  @ApiProperty({ example: 'Sprint 14 — Checkout v2' })
  name!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Complete payment gateway migration and checkout QA.',
  })
  goal!: string | null;

  @ApiProperty({ enum: SPRINT_STATUSES, example: 'active' })
  status!: SprintStatus;

  @ApiProperty({ type: String, nullable: true, example: '2026-12-01T00:00:00.000Z' })
  startDate!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '2026-12-14T23:59:59.000Z' })
  endDate!: string | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  completedAt!: string | null;

  @ApiProperty({ example: 12 })
  totalTasks!: number;

  @ApiProperty({ example: 9 })
  completedTasks!: number;

  @ApiProperty({ example: 3 })
  incompleteTasks!: number;

  @ApiProperty({ example: '2026-12-01T09:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: '2026-12-01T09:00:00.000Z' })
  updatedAt!: string;
}

export class CompleteSprintResponseDto implements CompleteSprintResponse {
  @ApiProperty({ type: SprintSummaryDto })
  sprint!: SprintSummaryDto;

  @ApiProperty({ example: 3 })
  rolledOverTaskCount!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '990e8400-e29b-41d4-a716-446655440004',
  })
  targetSprintId!: string | null;
}

export class DeleteSprintResponseDto implements DeleteSprintResponse {
  @ApiProperty({ example: true })
  deleted!: boolean;
}
