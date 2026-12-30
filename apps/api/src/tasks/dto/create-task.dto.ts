import {
  normalizeTaskDescription,
  normalizeTaskTags,
  normalizeTaskTitle,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_VALIDATION,
  type CreateTaskRequest,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from '@cadence/shared-types';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateTaskDto implements CreateTaskRequest {
  @ApiProperty({
    example: 'Implement Kanban drag-and-drop column reordering',
    minLength: TASK_VALIDATION.title.minLength,
    maxLength: TASK_VALIDATION.title.maxLength,
  })
  @Transform(({ value }) => (typeof value === 'string' ? normalizeTaskTitle(value) : value))
  @IsString()
  @MinLength(TASK_VALIDATION.title.minLength, {
    message: TASK_VALIDATION.title.minLengthMessage,
  })
  @MaxLength(TASK_VALIDATION.title.maxLength, {
    message: TASK_VALIDATION.title.maxLengthMessage,
  })
  @IsNotEmpty({ message: TASK_VALIDATION.title.requiredMessage })
  title!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Wire @dnd-kit sensors and optimistic status/position updates.',
    maxLength: TASK_VALIDATION.description.maxLength,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? normalizeTaskDescription(value) : value))
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(TASK_VALIDATION.description.maxLength, {
    message: TASK_VALIDATION.description.maxLengthMessage,
  })
  description?: string | null;

  @ApiPropertyOptional({ enum: TASK_STATUSES, example: 'todo' })
  @IsOptional()
  @IsIn(TASK_STATUSES, { message: TASK_VALIDATION.status.invalidMessage })
  status?: TaskStatus;

  @ApiPropertyOptional({ enum: TASK_PRIORITIES, example: 'high' })
  @IsOptional()
  @IsIn(TASK_PRIORITIES, { message: TASK_VALIDATION.priority.invalidMessage })
  priority?: TaskPriority;

  @ApiPropertyOptional({ enum: TASK_CATEGORIES, example: 'feature' })
  @IsOptional()
  @IsIn(TASK_CATEGORIES, { message: TASK_VALIDATION.category.invalidMessage })
  category?: TaskCategory;

  @ApiPropertyOptional({ type: [String], example: ['frontend', 'kanban'] })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? normalizeTaskTags(value) : value))
  @IsArray()
  @ArrayMaxSize(TASK_VALIDATION.tags.maxItems, {
    message: TASK_VALIDATION.tags.maxItemsMessage,
  })
  @IsString({ each: true })
  @MaxLength(TASK_VALIDATION.tags.maxTagLength, {
    each: true,
    message: TASK_VALIDATION.tags.maxLengthMessage,
  })
  @Matches(TASK_VALIDATION.tags.pattern, {
    each: true,
    message: TASK_VALIDATION.tags.invalidMessage,
  })
  tags?: string[];

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID('4', { message: 'sprintId must be a valid UUID' })
  sprintId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID('4', { message: 'assigneeId must be a valid UUID' })
  assigneeId?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 6 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsNumber({}, { message: TASK_VALIDATION.hours.invalidMessage })
  @Min(TASK_VALIDATION.hours.min, { message: TASK_VALIDATION.hours.invalidMessage })
  @Max(TASK_VALIDATION.hours.max, { message: TASK_VALIDATION.hours.invalidMessage })
  estimatedHours?: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 4.5 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @Type(() => Number)
  @IsNumber({}, { message: TASK_VALIDATION.hours.invalidMessage })
  @Min(TASK_VALIDATION.hours.min, { message: TASK_VALIDATION.hours.invalidMessage })
  @Max(TASK_VALIDATION.hours.max, { message: TASK_VALIDATION.hours.invalidMessage })
  actualHours?: number | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2026-12-31T00:00:00.000Z' })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsISO8601({}, { message: 'Due date must be a valid ISO date' })
  dueDate?: string | null;

  @ApiPropertyOptional({ type: Number, example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  position?: number;
}
