import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canTransitionSprintStatus,
  isSprintStatus,
  isValidSprintDateRange,
  normalizeSprintGoal,
  normalizeSprintName,
  SPRINT_STATUS,
  SPRINT_STATUSES,
  SPRINT_VALIDATION,
} from '../dist/index.js';

test('sprint status constants expose planned, active, and completed states', () => {
  assert.deepEqual(SPRINT_STATUSES, ['planned', 'active', 'completed']);
  assert.equal(SPRINT_STATUS.PLANNED, 'planned');
  assert.equal(SPRINT_STATUS.ACTIVE, 'active');
  assert.equal(SPRINT_STATUS.COMPLETED, 'completed');
  assert.equal(isSprintStatus('planned'), true);
  assert.equal(isSprintStatus('active'), true);
  assert.equal(isSprintStatus('completed'), true);
  assert.equal(isSprintStatus('archived'), false);
  assert.equal(isSprintStatus(null), false);
});

test('sprint name and goal helpers normalize whitespace and blank values', () => {
  assert.equal(normalizeSprintName('  Sprint 14 — Payments  '), 'Sprint 14 — Payments');
  assert.equal(normalizeSprintGoal('  Ship checkout v2  '), 'Ship checkout v2');
  assert.equal(normalizeSprintGoal('   '), null);
  assert.equal(normalizeSprintGoal(null), null);
  assert.equal(normalizeSprintGoal(undefined), null);
  assert.equal(SPRINT_VALIDATION.name.minLength, 2);
  assert.equal(SPRINT_VALIDATION.goal.maxLength, 500);
});

test('isValidSprintDateRange validates dates and enforces endDate >= startDate', () => {
  assert.equal(isValidSprintDateRange(null, null), true);
  assert.equal(isValidSprintDateRange('2026-12-01T00:00:00.000Z', null), true);
  assert.equal(isValidSprintDateRange(null, '2026-12-14T00:00:00.000Z'), true);
  assert.equal(
    isValidSprintDateRange('2026-12-01T00:00:00.000Z', '2026-12-14T00:00:00.000Z'),
    true,
  );
  assert.equal(
    isValidSprintDateRange('2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z'),
    true,
  );
  assert.equal(
    isValidSprintDateRange('2026-12-14T00:00:00.000Z', '2026-12-01T00:00:00.000Z'),
    false,
  );
  assert.equal(isValidSprintDateRange('not-a-date', '2026-12-14T00:00:00.000Z'), false);
  assert.equal(isValidSprintDateRange('2026-12-01T00:00:00.000Z', 'invalid'), false);
});

test('canTransitionSprintStatus enforces planned -> active -> completed lifecycle', () => {
  assert.equal(canTransitionSprintStatus('planned', 'active'), true);
  assert.equal(canTransitionSprintStatus('active', 'completed'), true);
  assert.equal(canTransitionSprintStatus('planned', 'completed'), false);
  assert.equal(canTransitionSprintStatus('active', 'planned'), false);
  assert.equal(canTransitionSprintStatus('completed', 'active'), false);
  assert.equal(canTransitionSprintStatus('completed', 'planned'), false);
  assert.equal(canTransitionSprintStatus('active', 'active'), false);
});
