import { TASK_STATUSES, type TaskStatus, type TaskSummary } from '@cadence/shared-types';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Archive, Calendar, CheckSquare, GripVertical, MessageSquare } from 'lucide-react';
import {
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from '../../lib/task-schemas';
import { UserAvatar } from '../ui/UserAvatar';
import {
  formatShortDate,
  TASK_CATEGORY_BADGE_CLASSES,
  TASK_PRIORITY_BADGE_CLASSES,
} from './task-badge-styles';

export interface KanbanCardProps {
  task: TaskSummary;
  isMoving: boolean;
  onSelectTask: (taskId: string) => void;
  onMoveToColumn: (taskId: string, targetStatus: TaskStatus) => void;
}

interface KanbanCardBodyProps {
  task: TaskSummary;
  isMoving?: boolean;
  isOverlay?: boolean;
  dragHandleProps?: React.ButtonHTMLAttributes<HTMLButtonElement>;
  onSelectTask?: (taskId: string) => void;
  onMoveToColumn?: (taskId: string, targetStatus: TaskStatus) => void;
}

function KanbanCardBody({
  task,
  isMoving = false,
  isOverlay = false,
  dragHandleProps,
  onSelectTask,
  onMoveToColumn,
}: KanbanCardBodyProps) {
  const visibleTags = task.tags.slice(0, 2);
  const overflowTagCount = Math.max(0, task.tags.length - visibleTags.length);

  return (
    <div
      className={`group rounded-xl border bg-white p-3 transition-colors dark:bg-slate-950 ${
        isOverlay
          ? 'border-indigo-300 shadow-xl ring-2 ring-indigo-500/30 dark:border-indigo-700 dark:ring-indigo-400/40'
          : 'border-slate-200 shadow-xs hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label={`Drag ${task.title}`}
            className="-ml-1 inline-flex h-6 w-5 shrink-0 cursor-grab items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300"
            {...dragHandleProps}
          >
            <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <span
            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${TASK_PRIORITY_BADGE_CLASSES[task.priority]}`}
          >
            {TASK_PRIORITY_LABELS[task.priority]}
          </span>

          <span
            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${TASK_CATEGORY_BADGE_CLASSES[task.category]}`}
          >
            {TASK_CATEGORY_LABELS[task.category]}
          </span>

          {task.isArchived ? (
            <span className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Archive className="h-2.5 w-2.5" aria-hidden="true" />
              Archived
            </span>
          ) : null}
        </div>

        {!isOverlay && onMoveToColumn ? (
          <select
            aria-label={`Move ${task.title} to column`}
            value={task.status}
            disabled={isMoving}
            onChange={(event) => {
              const nextStatus = event.target.value as TaskStatus;
              if (nextStatus !== task.status) {
                onMoveToColumn(task.id, nextStatus);
              }
            }}
            className="h-6 max-w-24 rounded border border-slate-200 bg-slate-50 px-1 text-[10px] font-medium text-slate-600 opacity-85 transition-opacity hover:opacity-100 focus:border-indigo-500 focus:opacity-100 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            {TASK_STATUSES.map((statusOption) => (
              <option key={statusOption} value={statusOption}>
                {TASK_STATUS_LABELS[statusOption]}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => onSelectTask?.(task.id)}
        className="mt-2 block w-full text-left text-sm leading-snug font-semibold text-slate-900 hover:text-indigo-600 focus:outline-none dark:text-slate-100 dark:hover:text-indigo-400"
      >
        <span className="line-clamp-2">{task.title}</span>
      </button>

      {visibleTags.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {visibleTags.map((tag) => (
            <span
              key={tag}
              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {tag}
            </span>
          ))}
          {overflowTagCount > 0 ? (
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
              +{overflowTagCount}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-2.5">
          {task.subtaskCount > 0 ? (
            <span
              className="inline-flex items-center gap-1"
              title={`${task.completedSubtaskCount} of ${task.subtaskCount} subtasks complete`}
            >
              <CheckSquare className="h-3 w-3" aria-hidden="true" />
              <span>
                {task.completedSubtaskCount}/{task.subtaskCount}
              </span>
            </span>
          ) : null}

          {task.commentCount > 0 ? (
            <span
              className="inline-flex items-center gap-1"
              title={`${task.commentCount} comments`}
            >
              <MessageSquare className="h-3 w-3" aria-hidden="true" />
              <span>{task.commentCount}</span>
            </span>
          ) : null}

          {task.dueDate ? (
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" aria-hidden="true" />
              <span>{formatShortDate(task.dueDate)}</span>
            </span>
          ) : null}
        </div>

        {task.assignee ? (
          <div className="shrink-0" title={`Assigned to ${task.assignee.name}`}>
            <UserAvatar name={task.assignee.name} avatarUrl={task.assignee.avatarUrl} size="sm" />
          </div>
        ) : (
          <span className="text-[10px] text-slate-400 dark:text-slate-500">Unassigned</span>
        )}
      </div>
    </div>
  );
}

export function KanbanCard({ task, isMoving, onSelectTask, onMoveToColumn }: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', task },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid={`kanban-card-${task.id}`}
      className={
        isDragging ? 'opacity-40 ring-1 ring-indigo-300 rounded-xl dark:ring-indigo-700' : ''
      }
    >
      <KanbanCardBody
        task={task}
        isMoving={isMoving}
        dragHandleProps={{ ...attributes, ...listeners }}
        onSelectTask={onSelectTask}
        onMoveToColumn={onMoveToColumn}
      />
    </div>
  );
}

export function KanbanCardOverlay({ task }: { task: TaskSummary }) {
  return <KanbanCardBody task={task} isOverlay />;
}
