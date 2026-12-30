import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_SORT_FIELDS,
  TASK_STATUSES,
  type TaskCategory,
  type TaskPriority,
  type TaskSortField,
  type TaskStatus,
} from './task.types';

/**
 * Shared validation constraints and error messages for Task, Subtask, and Comment DTOs/forms.
 */
export const TASK_VALIDATION = {
  title: {
    minLength: 2,
    maxLength: 200,
    requiredMessage: 'Task title is required',
    minLengthMessage: 'Task title must be at least 2 characters',
    maxLengthMessage: 'Task title must be at most 200 characters',
  },
  description: {
    maxLength: 5000,
    maxLengthMessage: 'Description must be at most 5000 characters',
  },
  tags: {
    maxItems: 10,
    maxTagLength: 32,
    pattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    maxItemsMessage: 'At most 10 tags are allowed per task',
    maxLengthMessage: 'Each tag must be at most 32 characters',
    invalidMessage: 'Tags may only contain lowercase letters, numbers, and hyphens',
  },
  hours: {
    min: 0,
    max: 1000,
    invalidMessage: 'Hours must be between 0 and 1000',
  },
  status: {
    invalidMessage: 'Invalid task status',
  },
  priority: {
    invalidMessage: 'Invalid task priority',
  },
  category: {
    invalidMessage: 'Invalid task category',
  },
  sortBy: {
    invalidMessage: 'Invalid task sort field',
  },
  subtask: {
    minLength: 1,
    maxLength: 200,
    requiredMessage: 'Subtask title is required',
    maxLengthMessage: 'Subtask title must be at most 200 characters',
  },
  comment: {
    minLength: 1,
    maxLength: 2000,
    requiredMessage: 'Comment body is required',
    maxLengthMessage: 'Comment must be at most 2000 characters',
  },
} as const;

/**
 * Normalizes a task title by trimming surrounding whitespace.
 */
export function normalizeTaskTitle(title: string): string {
  return title.trim();
}

/**
 * Normalizes an optional task description, collapsing blank strings to `null`.
 */
export function normalizeTaskDescription(description: string | null | undefined): string | null {
  if (description === null || description === undefined) {
    return null;
  }
  const trimmed = description.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalizes an array of tags by trimming, lowercasing, deduplicating, and dropping empty values.
 */
export function normalizeTaskTags(tags: readonly string[] | null | undefined): string[] {
  if (!tags || tags.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const raw of tags) {
    const clean = raw.trim().toLowerCase();
    if (!clean || seen.has(clean)) {
      continue;
    }
    seen.add(clean);
    normalized.push(clean);
  }

  return normalized;
}

/**
 * Normalizes a subtask title by trimming surrounding whitespace.
 */
export function normalizeSubtaskTitle(title: string): string {
  return title.trim();
}

/**
 * Normalizes a comment body by trimming surrounding whitespace.
 */
export function normalizeCommentBody(body: string): string {
  return body.trim();
}

/**
 * Type guard verifying whether a value is a supported `TaskStatus`.
 */
export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === 'string' && (TASK_STATUSES as readonly string[]).includes(value);
}

/**
 * Type guard verifying whether a value is a supported `TaskPriority`.
 */
export function isTaskPriority(value: unknown): value is TaskPriority {
  return typeof value === 'string' && (TASK_PRIORITIES as readonly string[]).includes(value);
}

/**
 * Type guard verifying whether a value is a supported `TaskCategory`.
 */
export function isTaskCategory(value: unknown): value is TaskCategory {
  return typeof value === 'string' && (TASK_CATEGORIES as readonly string[]).includes(value);
}

/**
 * Type guard verifying whether a value is a supported `TaskSortField`.
 */
export function isTaskSortField(value: unknown): value is TaskSortField {
  return typeof value === 'string' && (TASK_SORT_FIELDS as readonly string[]).includes(value);
}

/**
 * Validates optional task hour estimates/actuals within `[0, 1000]`.
 */
export function isValidTaskHours(hours: number | null | undefined): boolean {
  if (hours === null || hours === undefined) {
    return true;
  }
  return (
    typeof hours === 'number' &&
    Number.isFinite(hours) &&
    hours >= TASK_VALIDATION.hours.min &&
    hours <= TASK_VALIDATION.hours.max
  );
}
