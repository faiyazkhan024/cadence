import {
  TASK_CATEGORIES,
  TASK_FILTER_TOKENS,
  TASK_PRIORITIES,
  TASK_QUERY_DEFAULTS,
  TASK_SORT_FIELDS,
  TASK_STATUSES,
  TASK_VALIDATION,
  type ListTasksQuery,
  type SortOrder,
  type TaskCategory,
  type TaskPriority,
  type TaskSortField,
  type TaskStatus,
} from '@cadence/shared-types';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

const UUID_V4_OR_TOKEN_PATTERN = (token: string) =>
  new RegExp(
    `^(?:${token}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$`,
    'i',
  );

function parseStringArrayParam(value: unknown): unknown {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const items = Array.isArray(value) ? value : [value];
  const parsed = items
    .flatMap((entry) => (typeof entry === 'string' ? entry.split(',') : [entry]))
    .map((entry) => (typeof entry === 'string' ? entry.trim() : entry))
    .filter((entry) => entry !== '');

  return parsed.length > 0 ? parsed : undefined;
}

export class ListTasksQueryDto implements ListTasksQuery {
  @ApiPropertyOptional({ default: TASK_QUERY_DEFAULTS.page, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = TASK_QUERY_DEFAULTS.page;

  @ApiPropertyOptional({
    default: TASK_QUERY_DEFAULTS.limit,
    minimum: 1,
    maximum: TASK_QUERY_DEFAULTS.maxLimit,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TASK_QUERY_DEFAULTS.maxLimit)
  limit?: number = TASK_QUERY_DEFAULTS.limit;

  @ApiPropertyOptional({ description: 'Search across title, description, and tags' })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: TASK_STATUSES, isArray: true })
  @IsOptional()
  @Transform(({ value }) => parseStringArrayParam(value))
  @IsArray()
  @IsIn(TASK_STATUSES, { each: true, message: TASK_VALIDATION.status.invalidMessage })
  status?: TaskStatus[];

  @ApiPropertyOptional({ enum: TASK_PRIORITIES, isArray: true })
  @IsOptional()
  @Transform(({ value }) => parseStringArrayParam(value))
  @IsArray()
  @IsIn(TASK_PRIORITIES, { each: true, message: TASK_VALIDATION.priority.invalidMessage })
  priority?: TaskPriority[];

  @ApiPropertyOptional({ enum: TASK_CATEGORIES, isArray: true })
  @IsOptional()
  @Transform(({ value }) => parseStringArrayParam(value))
  @IsArray()
  @IsIn(TASK_CATEGORIES, { each: true, message: TASK_VALIDATION.category.invalidMessage })
  category?: TaskCategory[];

  @ApiPropertyOptional({ example: 'backend' })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const normalized = value.trim().toLowerCase();
    return normalized.length > 0 ? normalized : undefined;
  })
  @IsString()
  tag?: string;

  @ApiPropertyOptional({
    description: `User UUID or "${TASK_FILTER_TOKENS.UNASSIGNED_USER}"`,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @Matches(UUID_V4_OR_TOKEN_PATTERN(TASK_FILTER_TOKENS.UNASSIGNED_USER), {
    message: `assigneeId must be a valid UUID or "${TASK_FILTER_TOKENS.UNASSIGNED_USER}"`,
  })
  assigneeId?: string;

  @ApiPropertyOptional({
    description: `Sprint UUID or "${TASK_FILTER_TOKENS.BACKLOG_SPRINT}"`,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @Matches(UUID_V4_OR_TOKEN_PATTERN(TASK_FILTER_TOKENS.BACKLOG_SPRINT), {
    message: `sprintId must be a valid UUID or "${TASK_FILTER_TOKENS.BACKLOG_SPRINT}"`,
  })
  sprintId?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false' || value === undefined || value === '') return false;
    return value;
  })
  @IsBoolean()
  includeArchived?: boolean = false;

  @ApiPropertyOptional({ enum: TASK_SORT_FIELDS, default: TASK_QUERY_DEFAULTS.sortBy })
  @IsOptional()
  @IsIn(TASK_SORT_FIELDS, { message: TASK_VALIDATION.sortBy.invalidMessage })
  sortBy?: TaskSortField = TASK_QUERY_DEFAULTS.sortBy;

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: TASK_QUERY_DEFAULTS.sortOrder })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: SortOrder = TASK_QUERY_DEFAULTS.sortOrder;
}
