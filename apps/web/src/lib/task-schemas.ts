import {
  isValidTaskHours,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_VALIDATION,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from '@cadence/shared-types';
import { z } from 'zod';

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  in_progress: 'In Progress',
  in_review: 'In Review',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  feature: 'Feature',
  bug: 'Bug',
  improvement: 'Improvement',
  chore: 'Chore',
  docs: 'Docs',
};

export function parseOptionalHours(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return parsed;
}

const optionalHoursStringSchema = z
  .string()
  .trim()
  .refine((value) => {
    if (!value) return true;
    return isValidTaskHours(Number(value));
  }, TASK_VALIDATION.hours.invalidMessage);

export const taskFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, TASK_VALIDATION.title.requiredMessage)
    .min(TASK_VALIDATION.title.minLength, TASK_VALIDATION.title.minLengthMessage)
    .max(TASK_VALIDATION.title.maxLength, TASK_VALIDATION.title.maxLengthMessage),
  description: z
    .string()
    .trim()
    .max(TASK_VALIDATION.description.maxLength, TASK_VALIDATION.description.maxLengthMessage),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  category: z.enum(TASK_CATEGORIES),
  sprintId: z.string(),
  assigneeId: z.string(),
  dueDate: z.string().trim(),
  estimatedHours: optionalHoursStringSchema,
  actualHours: optionalHoursStringSchema,
  tags: z
    .array(
      z
        .string()
        .max(TASK_VALIDATION.tags.maxTagLength, TASK_VALIDATION.tags.maxLengthMessage)
        .regex(TASK_VALIDATION.tags.pattern, TASK_VALIDATION.tags.invalidMessage),
    )
    .max(TASK_VALIDATION.tags.maxItems, TASK_VALIDATION.tags.maxItemsMessage),
});

export type TaskFormValues = z.infer<typeof taskFormSchema>;
