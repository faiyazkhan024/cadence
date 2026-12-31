import type { TaskStatus, TaskSummary } from '@cadence/shared-types';
import { describe, expect, it } from 'vitest';
import {
  applyOptimisticTaskMove,
  groupTasksByStatus,
  moveTaskInColumns,
  toColumnDroppableId,
} from './kanban-utils';

function makeTask(id: string, status: TaskStatus, position: number): TaskSummary {
  return {
    id,
    workspaceId: 'ws-1',
    sprintId: null,
    assigneeId: null,
    reporterId: 'user-1',
    title: `Task ${id}`,
    description: null,
    status,
    priority: 'medium',
    category: 'feature',
    tags: [],
    estimatedHours: null,
    actualHours: null,
    dueDate: null,
    completedAt: null,
    position,
    isArchived: false,
    deletedAt: null,
    createdAt: '2026-12-30T10:00:00.000Z',
    updatedAt: '2026-12-30T10:00:00.000Z',
    assignee: null,
    reporter: null,
    sprint: null,
    subtaskCount: 0,
    completedSubtaskCount: 0,
    commentCount: 0,
  };
}

describe('kanban-utils', () => {
  it('groups tasks into all 6 status columns sorted by position ascending', () => {
    const grouped = groupTasksByStatus([
      makeTask('t2', 'todo', 2),
      makeTask('t1', 'todo', 0),
      makeTask('t3', 'in_progress', 0),
    ]);

    expect(grouped.todo.map((t) => t.id)).toEqual(['t1', 't2']);
    expect(grouped.in_progress.map((t) => t.id)).toEqual(['t3']);
    expect(grouped.backlog).toEqual([]);
    expect(grouped.completed).toEqual([]);
  });

  it('reorders within the same column and moves across columns cleanly', () => {
    const initial = groupTasksByStatus([
      makeTask('a', 'todo', 0),
      makeTask('b', 'todo', 1),
      makeTask('c', 'in_review', 0),
    ]);

    const sameColumn = moveTaskInColumns(initial, 'a', 'b');
    expect(sameColumn?.targetStatus).toBe('todo');
    expect(sameColumn?.targetPosition).toBe(1);
    expect(sameColumn?.columns.todo.map((t) => [t.id, t.position])).toEqual([
      ['b', 0],
      ['a', 1],
    ]);

    const crossCard = moveTaskInColumns(initial, 'a', 'c');
    expect(crossCard?.targetStatus).toBe('in_review');
    expect(crossCard?.targetPosition).toBe(0);
    expect(crossCard?.columns.todo.map((t) => [t.id, t.position])).toEqual([['b', 0]]);
    expect(crossCard?.columns.in_review.map((t) => [t.id, t.status, t.position])).toEqual([
      ['a', 'in_review', 0],
      ['c', 'in_review', 1],
    ]);

    const crossEmptyColumn = moveTaskInColumns(initial, 'a', toColumnDroppableId('completed'));
    expect(crossEmptyColumn?.targetStatus).toBe('completed');
    expect(crossEmptyColumn?.targetPosition).toBe(0);
    expect(crossEmptyColumn?.columns.completed.map((t) => t.id)).toEqual(['a']);
  });

  it('computes optimistic moves and normalizes positions', () => {
    const tasks = [
      makeTask('a', 'todo', 0),
      makeTask('b', 'todo', 1),
      makeTask('c', 'completed', 0),
    ];

    const updated = applyOptimisticTaskMove(tasks, 'b', 'completed', 0);
    const grouped = groupTasksByStatus(updated);
    expect(grouped.todo.map((t) => [t.id, t.position])).toEqual([['a', 0]]);
    expect(grouped.completed.map((t) => [t.id, t.status, t.position])).toEqual([
      ['b', 'completed', 0],
      ['c', 'completed', 1],
    ]);
  });
});
