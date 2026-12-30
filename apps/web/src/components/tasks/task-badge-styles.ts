import type { TaskActivity, TaskCategory, TaskPriority, TaskStatus } from '@cadence/shared-types';
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '../../lib/task-schemas';

export const TASK_STATUS_BADGE_CLASSES: Record<TaskStatus, string> = {
  backlog:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  todo: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300',
  in_progress:
    'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300',
  in_review:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  completed:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  cancelled:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
};

export const TASK_PRIORITY_BADGE_CLASSES: Record<TaskPriority, string> = {
  low: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  medium:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
  high: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  critical:
    'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
};

export const TASK_CATEGORY_BADGE_CLASSES: Record<TaskCategory, string> = {
  feature:
    'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300',
  bug: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
  improvement:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  chore:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  docs: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300',
};

export function formatShortDate(iso: string | null | undefined, utc = true): string {
  if (!iso) return 'Not set';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(utc ? { timeZone: 'UTC' } : {}),
  }).format(new Date(iso));
}

export function formatActivitySummary(activity: TaskActivity): string {
  switch (activity.action) {
    case 'created':
      return 'created this task';
    case 'status_changed': {
      const from = activity.oldValue
        ? (TASK_STATUS_LABELS[activity.oldValue as TaskStatus] ?? activity.oldValue)
        : 'none';
      const to = activity.newValue
        ? (TASK_STATUS_LABELS[activity.newValue as TaskStatus] ?? activity.newValue)
        : 'none';
      return `changed status from ${from} to ${to}`;
    }
    case 'priority_changed': {
      const from = activity.oldValue
        ? (TASK_PRIORITY_LABELS[activity.oldValue as TaskPriority] ?? activity.oldValue)
        : 'none';
      const to = activity.newValue
        ? (TASK_PRIORITY_LABELS[activity.newValue as TaskPriority] ?? activity.newValue)
        : 'none';
      return `changed priority from ${from} to ${to}`;
    }
    case 'assignee_changed':
      return activity.newValue ? 'updated task assignee' : 'unassigned task';
    case 'sprint_changed':
      return activity.newValue ? 'moved task to sprint' : 'moved task to Backlog';
    case 'archived':
      return 'archived this task';
    case 'restored':
      return 'restored this task from archive';
    case 'deleted':
      return 'deleted this task';
    case 'subtask_added':
      return `added subtask "${activity.newValue ?? ''}"`;
    case 'subtask_completed':
      return `completed subtask "${activity.newValue ?? ''}"`;
    case 'subtask_reopened':
      return `reopened subtask "${activity.newValue ?? ''}"`;
    case 'subtask_deleted':
      return `removed subtask "${activity.oldValue ?? ''}"`;
    case 'comment_added':
      return 'added a comment';
    case 'comment_updated':
      return 'edited a comment';
    case 'comment_deleted':
      return 'deleted a comment';
    default:
      return activity.field ? `updated ${activity.field}` : 'updated this task';
  }
}
