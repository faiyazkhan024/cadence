import { TASK_STATUSES, type TaskStatus, type TaskSummary } from '@cadence/shared-types';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useRef, useState } from 'react';
import { KanbanCardOverlay } from './KanbanCard';
import { KanbanColumn } from './KanbanColumn';
import {
  findTaskLocation,
  groupTasksByStatus,
  moveTaskInColumns,
  type KanbanColumnMap,
} from './kanban-utils';

export interface KanbanBoardProps {
  tasks: readonly TaskSummary[];
  totalTasks: number;
  movingTaskId: string | null;
  onSelectTask: (taskId: string) => void;
  onQuickAdd: (status: TaskStatus) => void;
  onMoveTask: (taskId: string, targetStatus: TaskStatus, targetPosition: number) => void;
}

export function KanbanBoard({
  tasks,
  totalTasks,
  movingTaskId,
  onSelectTask,
  onQuickAdd,
  onMoveTask,
}: KanbanBoardProps) {
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [dragColumns, setDragColumns] = useState<KanbanColumnMap | null>(null);
  const [collapsedStatuses, setCollapsedStatuses] = useState<Set<TaskStatus>>(() => new Set());
  const startColumnsRef = useRef<KanbanColumnMap | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const columns = activeTaskId && dragColumns ? dragColumns : groupTasksByStatus(tasks);
  const activeTask =
    activeTaskId !== null ? (findTaskLocation(columns, activeTaskId)?.task ?? null) : null;

  const toggleCollapse = (status: TaskStatus) => {
    setCollapsedStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }
      return next;
    });
  };

  const handleDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    const snapshot = groupTasksByStatus(tasks);
    startColumnsRef.current = snapshot;
    setDragColumns(snapshot);
    setActiveTaskId(id);
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (!event.over || !dragColumns) return;
    const activeId = String(event.active.id);
    const overId = String(event.over.id);
    if (activeId === overId) return;

    const currentOrigin = findTaskLocation(dragColumns, activeId);
    if (!currentOrigin) return;

    const preview = moveTaskInColumns(dragColumns, activeId, overId);
    if (!preview) return;

    // Only preview cross-column transitions in onDragOver; SortableContext animates same-column sorting cleanly
    if (preview.targetStatus !== currentOrigin.status) {
      setDragColumns(preview.columns);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const activeId = String(event.active.id);
    const startColumns = startColumnsRef.current;
    const currentColumns = dragColumns ?? groupTasksByStatus(tasks);

    let finalColumns = currentColumns;
    if (event.over) {
      const overId = String(event.over.id);
      if (activeId !== overId) {
        const moved = moveTaskInColumns(currentColumns, activeId, overId);
        if (moved) {
          finalColumns = moved.columns;
        }
      }
    }

    const origin = startColumns ? findTaskLocation(startColumns, activeId) : null;
    const destination = findTaskLocation(finalColumns, activeId);

    setActiveTaskId(null);
    setDragColumns(null);
    startColumnsRef.current = null;

    if (!destination) return;
    if (origin && origin.status === destination.status && origin.index === destination.index) {
      return;
    }

    onMoveTask(activeId, destination.status, destination.index);
  };

  const handleDragCancel = () => {
    setActiveTaskId(null);
    setDragColumns(null);
    startColumnsRef.current = null;
  };

  const handleQuickMoveToColumn = (taskId: string, targetStatus: TaskStatus) => {
    const currentColumns = groupTasksByStatus(tasks);
    const targetPosition = currentColumns[targetStatus].length;
    onMoveTask(taskId, targetStatus, targetPosition);
  };

  return (
    <div className="space-y-3">
      {totalTasks > tasks.length ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          Showing {tasks.length} of {totalTasks} tasks on the board. Narrow by Sprint or filters to
          view remaining tasks.
        </p>
      ) : null}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        <div
          aria-label="Kanban board"
          className="flex snap-x snap-mandatory items-start gap-4 overflow-x-auto pb-4"
        >
          {TASK_STATUSES.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              tasks={columns[status]}
              collapsed={collapsedStatuses.has(status)}
              movingTaskId={movingTaskId}
              onToggleCollapse={toggleCollapse}
              onQuickAdd={onQuickAdd}
              onSelectTask={onSelectTask}
              onMoveToColumn={handleQuickMoveToColumn}
            />
          ))}
        </div>

        <DragOverlay>{activeTask ? <KanbanCardOverlay task={activeTask} /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}
