import {
  isTaskStatus,
  TASK_STATUSES,
  type TaskStatus,
  type TaskSummary,
} from '@cadence/shared-types';
import { arrayMove } from '@dnd-kit/sortable';

export type KanbanColumnMap = Record<TaskStatus, TaskSummary[]>;

const COLUMN_DROPPABLE_PREFIX = 'column:';

export function toColumnDroppableId(status: TaskStatus): string {
  return `${COLUMN_DROPPABLE_PREFIX}${status}`;
}

export function parseColumnDroppableId(id: string): TaskStatus | null {
  if (!id.startsWith(COLUMN_DROPPABLE_PREFIX)) return null;
  const candidate = id.slice(COLUMN_DROPPABLE_PREFIX.length);
  return isTaskStatus(candidate) ? candidate : null;
}

export function createEmptyColumns(): KanbanColumnMap {
  return {
    backlog: [],
    todo: [],
    in_progress: [],
    in_review: [],
    completed: [],
    cancelled: [],
  };
}

export function groupTasksByStatus(tasks: readonly TaskSummary[]): KanbanColumnMap {
  const columns = createEmptyColumns();

  for (const task of tasks) {
    columns[task.status].push(task);
  }

  for (const status of TASK_STATUSES) {
    columns[status].sort(
      (a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt),
    );
  }

  return columns;
}

export function findTaskLocation(
  columns: KanbanColumnMap,
  taskId: string,
): { status: TaskStatus; index: number; task: TaskSummary } | null {
  for (const status of TASK_STATUSES) {
    const index = columns[status].findIndex((item) => item.id === taskId);
    if (index !== -1) {
      return { status, index, task: columns[status][index] };
    }
  }
  return null;
}

function reindexColumn(items: TaskSummary[], status: TaskStatus): TaskSummary[] {
  return items.map((item, position) =>
    item.status === status && item.position === position ? item : { ...item, status, position },
  );
}

/**
 * Pure helper computing the updated Kanban columns when moving `activeId`
 * onto either a `column:<status>` droppable or another task card `overId`.
 */
export function moveTaskInColumns(
  columns: KanbanColumnMap,
  activeId: string,
  overId: string,
): {
  columns: KanbanColumnMap;
  targetStatus: TaskStatus;
  targetPosition: number;
} | null {
  const origin = findTaskLocation(columns, activeId);
  if (!origin) return null;

  const overColumn = parseColumnDroppableId(overId);
  const overTask = overColumn ? null : findTaskLocation(columns, overId);
  const targetStatus = overColumn ?? overTask?.status ?? null;
  if (!targetStatus) return null;

  if (origin.status === targetStatus) {
    const currentList = columns[origin.status];
    const nextIndex = overTask ? overTask.index : Math.max(0, currentList.length - 1);
    if (origin.index === nextIndex) {
      return null;
    }

    const reordered = reindexColumn(arrayMove(currentList, origin.index, nextIndex), targetStatus);
    return {
      columns: {
        ...columns,
        [targetStatus]: reordered,
      },
      targetStatus,
      targetPosition: nextIndex,
    };
  }

  const nextSource = reindexColumn(
    columns[origin.status].filter((item) => item.id !== activeId),
    origin.status,
  );
  const targetItems = [...columns[targetStatus]];
  const insertIndex = overTask ? overTask.index : targetItems.length;
  const movedCard: TaskSummary = {
    ...origin.task,
    status: targetStatus,
    position: insertIndex,
  };
  targetItems.splice(insertIndex, 0, movedCard);

  return {
    columns: {
      ...columns,
      [origin.status]: nextSource,
      [targetStatus]: reindexColumn(targetItems, targetStatus),
    },
    targetStatus,
    targetPosition: insertIndex,
  };
}

/**
 * Computes optimistic updated `TaskSummary[]` list after moving `taskId`
 * to `targetStatus` at `targetPosition`.
 */
export function applyOptimisticTaskMove(
  tasks: readonly TaskSummary[],
  taskId: string,
  targetStatus: TaskStatus,
  targetPosition: number,
): TaskSummary[] {
  const columns = groupTasksByStatus(tasks);
  const origin = findTaskLocation(columns, taskId);
  if (!origin) return [...tasks];

  const movedTask: TaskSummary = { ...origin.task, status: targetStatus };

  if (origin.status === targetStatus) {
    const siblings = columns[targetStatus].filter((item) => item.id !== taskId);
    const clamped = Math.max(0, Math.min(targetPosition, siblings.length));
    siblings.splice(clamped, 0, movedTask);
    columns[targetStatus] = reindexColumn(siblings, targetStatus);
  } else {
    columns[origin.status] = reindexColumn(
      columns[origin.status].filter((item) => item.id !== taskId),
      origin.status,
    );
    const targetSiblings = [...columns[targetStatus]];
    const clamped = Math.max(0, Math.min(targetPosition, targetSiblings.length));
    targetSiblings.splice(clamped, 0, movedTask);
    columns[targetStatus] = reindexColumn(targetSiblings, targetStatus);
  }

  return TASK_STATUSES.flatMap((status) => columns[status]);
}
