import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type PaginationMeta,
  type SortOrder,
  type TaskPriority,
  type TaskSortField,
  type TaskStatus,
  type TaskSummary,
  type UpdateTaskRequest,
} from '@cadence/shared-types';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckSquare,
  MessageSquare,
  Pencil,
} from 'lucide-react';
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
  TASK_STATUS_BADGE_CLASSES,
} from './task-badge-styles';

export interface TaskDataTableProps {
  tasks: TaskSummary[];
  meta: PaginationMeta;
  sortBy: TaskSortField;
  sortOrder: SortOrder;
  updatingTaskId: string | null;
  onSort: (field: TaskSortField) => void;
  onPageChange: (nextPage: number) => void;
  onLimitChange: (nextLimit: number) => void;
  onSelectTask: (taskId: string) => void;
  onEditTask: (task: TaskSummary) => void;
  onInlineUpdate: (taskId: string, patch: UpdateTaskRequest) => void;
  onToggleArchive: (task: TaskSummary) => void;
}

interface SortableHeaderProps {
  label: string;
  field: TaskSortField;
  activeField: TaskSortField;
  activeOrder: SortOrder;
  onSort: (field: TaskSortField) => void;
}

function SortableHeader({ label, field, activeField, activeOrder, onSort }: SortableHeaderProps) {
  const isActive = activeField === field;
  const ariaSort = isActive ? (activeOrder === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <th scope="col" aria-sort={ariaSort} className="px-4 py-3 text-left whitespace-nowrap">
      <button
        type="button"
        onClick={() => onSort(field)}
        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
      >
        <span>{label}</span>
        {isActive ? (
          activeOrder === 'asc' ? (
            <ArrowUp
              className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
          ) : (
            <ArrowDown
              className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
          )
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 opacity-45" aria-hidden="true" />
        )}
      </button>
    </th>
  );
}

export function TaskDataTable({
  tasks,
  meta,
  sortBy,
  sortOrder,
  updatingTaskId,
  onSort,
  onPageChange,
  onLimitChange,
  onSelectTask,
  onEditTask,
  onInlineUpdate,
  onToggleArchive,
}: TaskDataTableProps) {
  const startRow = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const endRow = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
          <thead className="bg-slate-50/80 dark:bg-slate-950/60">
            <tr>
              <SortableHeader
                label="Title"
                field="title"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <SortableHeader
                label="Status"
                field="status"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <SortableHeader
                label="Priority"
                field="priority"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <th
                scope="col"
                className="px-4 py-3 text-left text-xs font-semibold whitespace-nowrap text-slate-600 dark:text-slate-400"
              >
                Category
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-left text-xs font-semibold whitespace-nowrap text-slate-600 dark:text-slate-400"
              >
                Sprint
              </th>
              <th
                scope="col"
                className="px-4 py-3 text-left text-xs font-semibold whitespace-nowrap text-slate-600 dark:text-slate-400"
              >
                Assignee
              </th>
              <SortableHeader
                label="Est. / Act."
                field="estimatedHours"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <SortableHeader
                label="Due Date"
                field="dueDate"
                activeField={sortBy}
                activeOrder={sortOrder}
                onSort={onSort}
              />
              <th
                scope="col"
                className="px-4 py-3 text-right text-xs font-semibold whitespace-nowrap text-slate-600 dark:text-slate-400"
              >
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {tasks.map((task) => {
              const isBusy = updatingTaskId === task.id;

              return (
                <tr
                  key={task.id}
                  className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                >
                  <td className="max-w-sm px-4 py-3 align-top">
                    <button
                      type="button"
                      onClick={() => onSelectTask(task.id)}
                      className="text-left text-sm font-medium text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                    >
                      {task.title}
                    </button>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {task.isArchived ? (
                        <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                          Archived
                        </span>
                      ) : null}

                      {task.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {tag}
                        </span>
                      ))}

                      {task.subtaskCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <CheckSquare className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {task.completedSubtaskCount}/{task.subtaskCount}
                          </span>
                        </span>
                      ) : null}

                      {task.commentCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <MessageSquare className="h-3 w-3" aria-hidden="true" />
                          <span>{task.commentCount}</span>
                        </span>
                      ) : null}
                    </div>
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap">
                    <select
                      aria-label={`Status for ${task.title}`}
                      value={task.status}
                      disabled={isBusy}
                      onChange={(event) =>
                        onInlineUpdate(task.id, { status: event.target.value as TaskStatus })
                      }
                      className={`h-7 rounded-full border px-2 text-xs font-medium focus:outline-none disabled:opacity-60 ${TASK_STATUS_BADGE_CLASSES[task.status]}`}
                    >
                      {TASK_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {TASK_STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap">
                    <select
                      aria-label={`Priority for ${task.title}`}
                      value={task.priority}
                      disabled={isBusy}
                      onChange={(event) =>
                        onInlineUpdate(task.id, { priority: event.target.value as TaskPriority })
                      }
                      className={`h-7 rounded-full border px-2 text-xs font-medium focus:outline-none disabled:opacity-60 ${TASK_PRIORITY_BADGE_CLASSES[task.priority]}`}
                    >
                      {TASK_PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {TASK_PRIORITY_LABELS[priority]}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${TASK_CATEGORY_BADGE_CLASSES[task.category]}`}
                    >
                      {TASK_CATEGORY_LABELS[task.category]}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600 dark:text-slate-400">
                    {task.sprint ? task.sprint.name : 'Backlog'}
                  </td>

                  <td className="px-4 py-3 whitespace-nowrap">
                    {task.assignee ? (
                      <div className="flex items-center gap-2">
                        <UserAvatar
                          name={task.assignee.name}
                          avatarUrl={task.assignee.avatarUrl}
                          size="sm"
                        />
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {task.assignee.name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 dark:text-slate-500">Unassigned</span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600 dark:text-slate-400">
                    {task.estimatedHours ?? '—'}h / {task.actualHours ?? '—'}h
                  </td>

                  <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600 dark:text-slate-400">
                    {task.dueDate ? formatShortDate(task.dueDate) : '—'}
                  </td>

                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Edit ${task.title}`}
                        onClick={() => onEditTask(task)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={
                          task.isArchived ? `Restore ${task.title}` : `Archive ${task.title}`
                        }
                        onClick={() => onToggleArchive(task)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      >
                        {task.isArchived ? (
                          <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <p>
          Showing {startRow}–{endRow} of {meta.total} tasks
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Tasks per page"
            value={meta.limit}
            onChange={(event) => onLimitChange(Number(event.target.value))}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
          >
            <option value={10}>10 per page</option>
            <option value={20}>20 per page</option>
            <option value={50}>50 per page</option>
          </select>

          <button
            type="button"
            disabled={!meta.hasPreviousPage}
            onClick={() => onPageChange(meta.page - 1)}
            className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Previous
          </button>

          <span className="px-1 font-medium text-slate-700 dark:text-slate-300">
            Page {meta.page} of {Math.max(1, meta.totalPages)}
          </span>

          <button
            type="button"
            disabled={!meta.hasNextPage}
            onClick={() => onPageChange(meta.page + 1)}
            className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
