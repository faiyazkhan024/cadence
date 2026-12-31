import type { TaskStatus, TaskSummary } from '@cadence/shared-types';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { TASK_STATUS_LABELS } from '../../lib/task-schemas';
import { KanbanCard } from './KanbanCard';
import { toColumnDroppableId } from './kanban-utils';

export interface KanbanColumnProps {
  status: TaskStatus;
  tasks: TaskSummary[];
  collapsed: boolean;
  movingTaskId: string | null;
  onToggleCollapse: (status: TaskStatus) => void;
  onQuickAdd: (status: TaskStatus) => void;
  onSelectTask: (taskId: string) => void;
  onMoveToColumn: (taskId: string, targetStatus: TaskStatus) => void;
}

const COLUMN_DOT_CLASSES: Record<TaskStatus, string> = {
  backlog: 'bg-slate-400',
  todo: 'bg-sky-500',
  in_progress: 'bg-indigo-500',
  in_review: 'bg-amber-500',
  completed: 'bg-emerald-500',
  cancelled: 'bg-rose-500',
};

export function KanbanColumn({
  status,
  tasks,
  collapsed,
  movingTaskId,
  onToggleCollapse,
  onQuickAdd,
  onSelectTask,
  onMoveToColumn,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: toColumnDroppableId(status),
    data: { type: 'column', status },
  });

  const label = TASK_STATUS_LABELS[status];

  if (collapsed) {
    return (
      <section
        ref={setNodeRef}
        aria-label={`${label} column, ${tasks.length} tasks (collapsed)`}
        data-testid={`kanban-column-${status}`}
        className={`flex w-14 shrink-0 flex-col items-center gap-3 rounded-xl border p-2.5 transition-colors ${
          isOver
            ? 'border-indigo-300 bg-indigo-50/50 ring-2 ring-indigo-500/40 dark:border-indigo-700 dark:bg-indigo-950/30 dark:ring-indigo-400/40'
            : 'border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60'
        }`}
      >
        <button
          type="button"
          aria-label={`Expand ${label} column`}
          onClick={() => onToggleCollapse(status)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <span
          className={`h-2.5 w-2.5 rounded-full ${COLUMN_DOT_CLASSES[status]}`}
          aria-hidden="true"
        />

        <span className="rounded-full bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
          {tasks.length}
        </span>

        <span className="mt-1 text-xs font-semibold tracking-wide text-slate-600 [writing-mode:vertical-rl] dark:text-slate-300">
          {label}
        </span>
      </section>
    );
  }

  return (
    <section
      ref={setNodeRef}
      aria-label={`${label} column, ${tasks.length} tasks`}
      data-testid={`kanban-column-${status}`}
      className={`flex w-72 shrink-0 flex-col rounded-xl border p-2.5 transition-colors ${
        isOver
          ? 'border-indigo-300 bg-indigo-50/40 ring-2 ring-indigo-500/40 dark:border-indigo-700 dark:bg-indigo-950/30 dark:ring-indigo-400/40'
          : 'border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60'
      }`}
    >
      <header className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${COLUMN_DOT_CLASSES[status]}`}
            aria-hidden="true"
          />
          <h2 className="truncate text-xs font-semibold tracking-tight text-slate-800 dark:text-slate-100">
            {label}
          </h2>
          <span className="rounded-full bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
            {tasks.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Add task to ${label}`}
            onClick={() => onQuickAdd(status)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={`Collapse ${label} column`}
            onClick={() => onToggleCollapse(status)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-24 flex-1 flex-col gap-2.5">
          {tasks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white/50 px-3 py-6 text-center dark:border-slate-800 dark:bg-slate-950/40">
              <p className="text-xs text-slate-400 dark:text-slate-500">No tasks in {label}</p>
              <button
                type="button"
                onClick={() => onQuickAdd(status)}
                className="mt-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Add task</span>
              </button>
            </div>
          ) : (
            tasks.map((task) => (
              <KanbanCard
                key={task.id}
                task={task}
                isMoving={movingTaskId === task.id}
                onSelectTask={onSelectTask}
                onMoveToColumn={onMoveToColumn}
              />
            ))
          )}
        </div>
      </SortableContext>
    </section>
  );
}
