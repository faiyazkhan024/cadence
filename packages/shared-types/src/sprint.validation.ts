import { SPRINT_STATUS, SPRINT_STATUSES, type SprintStatus } from './sprint.types';

/**
 * Shared validation constraints and error messages for sprint DTOs and forms.
 */
export const SPRINT_VALIDATION = {
  name: {
    minLength: 2,
    maxLength: 100,
    requiredMessage: 'Sprint name is required',
    minLengthMessage: 'Sprint name must be at least 2 characters',
    maxLengthMessage: 'Sprint name must be at most 100 characters',
  },
  goal: {
    maxLength: 500,
    maxLengthMessage: 'Sprint goal must be at most 500 characters',
  },
  dates: {
    invalidDateMessage: 'Please provide a valid date',
    invalidRangeMessage: 'End date must be on or after the start date',
  },
  status: {
    invalidMessage: 'Status must be planned, active, or completed',
  },
} as const;

/**
 * Normalizes a sprint display name by trimming surrounding whitespace.
 */
export function normalizeSprintName(name: string): string {
  return name.trim();
}

/**
 * Normalizes an optional sprint goal by trimming and collapsing blank strings to `null`.
 */
export function normalizeSprintGoal(goal: string | null | undefined): string | null {
  if (goal === null || goal === undefined) {
    return null;
  }
  const trimmed = goal.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Type guard verifying whether a value is a supported `SprintStatus`.
 */
export function isSprintStatus(value: unknown): value is SprintStatus {
  return typeof value === 'string' && (SPRINT_STATUSES as readonly string[]).includes(value);
}

function parseOptionalDate(value: string | Date | null | undefined): number | null | 'invalid' {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return null;
  }
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isNaN(ms) ? 'invalid' : ms;
}

/**
 * Validates optional sprint start/end dates and ensures `endDate >= startDate` when both exist.
 */
export function isValidSprintDateRange(
  startDate?: string | Date | null,
  endDate?: string | Date | null,
): boolean {
  const startMs = parseOptionalDate(startDate);
  const endMs = parseOptionalDate(endDate);

  if (startMs === 'invalid' || endMs === 'invalid') {
    return false;
  }

  if (startMs !== null && endMs !== null) {
    return endMs >= startMs;
  }

  return true;
}

/**
 * Checks whether a sprint status transition follows Cadence's lifecycle (`planned -> active -> completed`).
 */
export function canTransitionSprintStatus(current: SprintStatus, next: SprintStatus): boolean {
  if (current === SPRINT_STATUS.PLANNED && next === SPRINT_STATUS.ACTIVE) {
    return true;
  }
  if (current === SPRINT_STATUS.ACTIVE && next === SPRINT_STATUS.COMPLETED) {
    return true;
  }
  return false;
}
