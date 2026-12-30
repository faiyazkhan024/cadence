import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isTaskCategory,
  isTaskPriority,
  isTaskSortField,
  isTaskStatus,
  isValidTaskHours,
  normalizeCommentBody,
  normalizeSubtaskTitle,
  normalizeTaskDescription,
  normalizeTaskTags,
  normalizeTaskTitle,
  TASK_CATEGORIES,
  TASK_CATEGORY,
  TASK_FILTER_TOKENS,
  TASK_PRIORITIES,
  TASK_PRIORITY,
  TASK_QUERY_DEFAULTS,
  TASK_SORT_FIELDS,
  TASK_STATUS,
  TASK_STATUSES,
  TASK_VALIDATION,
} from '../dist/index.js';

test('task enum constants and type guards cover statuses, priorities, categories, and sort fields', () => {
  assert.deepEqual(TASK_STATUSES, [
    'backlog',
    'todo',
    'in_progress',
    'in_review',
    'completed',
    'cancelled',
  ]);
  assert.equal(TASK_STATUS.IN_PROGRESS, 'in_progress');
  assert.deepEqual(TASK_PRIORITIES, ['low', 'medium', 'high', 'critical']);
  assert.equal(TASK_PRIORITY.CRITICAL, 'critical');
  assert.deepEqual(TASK_CATEGORIES, ['feature', 'bug', 'improvement', 'chore', 'docs']);
  assert.equal(TASK_CATEGORY.BUG, 'bug');

  assert.equal(isTaskStatus('in_review'), true);
  assert.equal(isTaskStatus('done'), false);
  assert.equal(isTaskPriority('high'), true);
  assert.equal(isTaskPriority('urgent'), false);
  assert.equal(isTaskCategory('docs'), true);
  assert.equal(isTaskCategory('unknown'), false);

  assert.equal(isTaskSortField('dueDate'), true);
  assert.equal(isTaskSortField('estimatedHours'), true);
  assert.equal(isTaskSortField('passwordHash'), false);
  assert.equal(TASK_SORT_FIELDS.includes('actualHours'), true);
  assert.equal(TASK_QUERY_DEFAULTS.limit, 20);
  assert.equal(TASK_FILTER_TOKENS.BACKLOG_SPRINT, 'backlog');
});

test('task, subtask, comment, and tag normalization helpers sanitize inputs', () => {
  assert.equal(normalizeTaskTitle('  Build Kanban DnD  '), 'Build Kanban DnD');
  assert.equal(normalizeTaskDescription('   '), null);
  assert.equal(normalizeTaskDescription('  Detailed specs  '), 'Detailed specs');
  assert.equal(normalizeTaskDescription(null), null);
  assert.equal(normalizeSubtaskTitle('  Add unit tests  '), 'Add unit tests');
  assert.equal(normalizeCommentBody('  Looks good!  '), 'Looks good!');
  assert.deepEqual(normalizeTaskTags([' API ', 'api', 'Frontend-UI', '', 'backend']), [
    'api',
    'frontend-ui',
    'backend',
  ]);
  assert.deepEqual(normalizeTaskTags(null), []);
  assert.equal(TASK_VALIDATION.title.maxLength, 200);
});

test('isValidTaskHours enforces non-negative finite hours within bounds', () => {
  assert.equal(isValidTaskHours(null), true);
  assert.equal(isValidTaskHours(undefined), true);
  assert.equal(isValidTaskHours(0), true);
  assert.equal(isValidTaskHours(8.5), true);
  assert.equal(isValidTaskHours(1000), true);
  assert.equal(isValidTaskHours(-0.5), false);
  assert.equal(isValidTaskHours(1001), false);
  assert.equal(isValidTaskHours(Number.NaN), false);
  assert.equal(isValidTaskHours(Number.POSITIVE_INFINITY), false);
});
