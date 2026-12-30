import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskDetail,
  type TaskPriority,
  type TaskStatus,
  type UpdateTaskRequest,
} from '@cadence/shared-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Pencil, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isApiClientError } from '../../lib/api-error';
import { sprintApi } from '../../lib/sprint-api';
import { taskApi } from '../../lib/task-api';
import {
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from '../../lib/task-schemas';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuthStore } from '../../stores/auth.store';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import {
  formatShortDate,
  TASK_CATEGORY_BADGE_CLASSES,
  TASK_STATUS_BADGE_CLASSES,
} from './task-badge-styles';
import { TaskCollaborationPanel } from './TaskCollaborationPanel';
import { TaskSubtaskChecklist } from './TaskSubtaskChecklist';

export interface TaskDetailDrawerProps {
  open: boolean;
  workspaceId: string;
  taskId: string | null;
  isAdmin?: boolean;
  onClose: () => void;
  onEditTask?: (task: TaskDetail) => void;
  onDeleted?: (taskId: string) => void;
}

const INLINE_SELECT_CLASS_NAME =
  'h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export function TaskDetailDrawer({
  open,
  workspaceId,
  taskId,
  isAdmin = false,
  onClose,
  onEditTask,
  onDeleted,
}: TaskDetailDrawerProps) {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);

  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutatingMeta, setIsMutatingMeta] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const taskQuery = useQuery({
    queryKey: ['workspaces', workspaceId, 'tasks', taskId],
    queryFn: () => taskApi.getTask(workspaceId, taskId!),
    enabled: open && Boolean(workspaceId) && Boolean(taskId),
  });

  const sprintsQuery = useQuery({
    queryKey: ['workspaces', workspaceId, 'sprints'],
    queryFn: () => sprintApi.listSprints(workspaceId),
    enabled: open && Boolean(workspaceId),
  });

  const workspaceDetailQuery = useQuery({
    queryKey: ['workspaces', workspaceId],
    queryFn: () => workspaceApi.getWorkspace(workspaceId),
    enabled: open && Boolean(workspaceId),
  });

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        setConfirmDelete(false);
        setActionError(null);
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isDeleting, onClose]);

  if (!open || !taskId) {
    return null;
  }

  const task = taskQuery.data;

  const invalidateTaskAndWorkspaceCaches = () => {
    void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'tasks', taskId] });
    void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });
  };

  const handleClose = () => {
    if (isDeleting) return;
    setConfirmDelete(false);
    setActionError(null);
    onClose();
  };

  const handleInlineUpdate = async (patch: UpdateTaskRequest) => {
    if (!task) return;
    setActionError(null);
    setIsMutatingMeta(true);

    try {
      await taskApi.updateTask(workspaceId, task.id, patch);
      invalidateTaskAndWorkspaceCaches();
    } catch (error) {
      setActionError(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to update task.',
      );
    } finally {
      setIsMutatingMeta(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!task) return;
    setActionError(null);
    setIsMutatingMeta(true);

    try {
      if (task.isArchived) {
        await taskApi.restoreTask(workspaceId, task.id);
      } else {
        await taskApi.archiveTask(workspaceId, task.id);
      }
      invalidateTaskAndWorkspaceCaches();
    } catch (error) {
      setActionError(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to update archive state.',
      );
    } finally {
      setIsMutatingMeta(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!task) return;
    setActionError(null);
    setIsDeleting(true);

    try {
      await taskApi.deleteTask(workspaceId, task.id);
      queryClient.removeQueries({ queryKey: ['workspaces', workspaceId, 'tasks', task.id] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });
      setConfirmDelete(false);
      onDeleted?.(task.id);
      onClose();
    } catch (error) {
      setConfirmDelete(false);
      setActionError(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to delete task.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const sprints = sprintsQuery.data ?? [];
  const availableSprints = sprints.filter(
    (s) => s.status !== 'completed' || s.id === task?.sprintId,
  );
  const members = workspaceDetailQuery.data?.members ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={task ? 'task-drawer-title' : 'task-drawer-loading'}
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-2">
            {task ? (
              <>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TASK_STATUS_BADGE_CLASSES[task.status]}`}
                >
                  {TASK_STATUS_LABELS[task.status]}
                </span>
                {task.isArchived ? (
                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    Archived
                  </span>
                ) : null}
              </>
            ) : (
              <span
                id="task-drawer-loading"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Task details
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {task ? (
              <>
                {onEditTask ? (
                  <button
                    type="button"
                    aria-label="Edit task details"
                    onClick={() => onEditTask(task)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}

                <button
                  type="button"
                  disabled={isMutatingMeta}
                  aria-label={task.isArchived ? 'Restore task' : 'Archive task'}
                  title={task.isArchived ? 'Restore task' : 'Archive task'}
                  onClick={() => void handleArchiveToggle()}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                >
                  {task.isArchived ? (
                    <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                {confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => void handleDeleteTask()}
                      className="inline-flex h-8 items-center rounded-lg bg-rose-600 px-2.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setConfirmDelete(false)}
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label="Delete task"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </>
            ) : null}

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close task detail drawer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <AuthErrorBanner message={actionError} />

          {taskQuery.isPending && !task ? (
            <div aria-label="Loading task details" className="space-y-4">
              <div className="h-7 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-16 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-36 w-full animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70" />
            </div>
          ) : taskQuery.isError && !task ? (
            <div className="space-y-3 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
              <AuthErrorBanner
                message={
                  taskQuery.error instanceof Error
                    ? taskQuery.error.message
                    : 'Unable to load task details.'
                }
              />
              <button
                type="button"
                onClick={() => void taskQuery.refetch()}
                className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Retry
              </button>
            </div>
          ) : task ? (
            <>
              <div>
                <h2
                  id="task-drawer-title"
                  className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100"
                >
                  {task.title}
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-400">
                  {task.description ?? 'No description provided.'}
                </p>
              </div>

              <section
                aria-label="Task metadata"
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div>
                  <label
                    htmlFor="drawer-task-status"
                    className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                  >
                    Status
                  </label>
                  <select
                    id="drawer-task-status"
                    value={task.status}
                    disabled={isMutatingMeta}
                    onChange={(event) =>
                      void handleInlineUpdate({ status: event.target.value as TaskStatus })
                    }
                    className={INLINE_SELECT_CLASS_NAME}
                  >
                    {TASK_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {TASK_STATUS_LABELS[status]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-task-priority"
                    className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                  >
                    Priority
                  </label>
                  <select
                    id="drawer-task-priority"
                    value={task.priority}
                    disabled={isMutatingMeta}
                    onChange={(event) =>
                      void handleInlineUpdate({ priority: event.target.value as TaskPriority })
                    }
                    className={INLINE_SELECT_CLASS_NAME}
                  >
                    {TASK_PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {TASK_PRIORITY_LABELS[priority]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-task-sprint"
                    className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                  >
                    Sprint
                  </label>
                  <select
                    id="drawer-task-sprint"
                    value={task.sprintId ?? ''}
                    disabled={isMutatingMeta}
                    onChange={(event) =>
                      void handleInlineUpdate({ sprintId: event.target.value || null })
                    }
                    className={INLINE_SELECT_CLASS_NAME}
                  >
                    <option value="">Backlog (No sprint)</option>
                    {availableSprints.map((sprint) => (
                      <option key={sprint.id} value={sprint.id}>
                        {sprint.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="drawer-task-assignee"
                    className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                  >
                    Assignee
                  </label>
                  <select
                    id="drawer-task-assignee"
                    value={task.assigneeId ?? ''}
                    disabled={isMutatingMeta}
                    onChange={(event) =>
                      void handleInlineUpdate({ assigneeId: event.target.value || null })
                    }
                    className={INLINE_SELECT_CLASS_NAME}
                  >
                    <option value="">Unassigned</option>
                    {members.map((member) => (
                      <option key={member.userId} value={member.userId}>
                        {member.user.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Category & Due Date
                  </span>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-medium ${TASK_CATEGORY_BADGE_CLASSES[task.category]}`}
                    >
                      {TASK_CATEGORY_LABELS[task.category]}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {formatShortDate(task.dueDate)}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Hours
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-300">
                    Est. {task.estimatedHours ?? '—'}h · Actual {task.actualHours ?? '—'}h
                  </p>
                </div>

                {task.tags.length > 0 ? (
                  <div className="sm:col-span-2">
                    <span className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Tags
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {task.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </section>

              <TaskSubtaskChecklist
                workspaceId={workspaceId}
                taskId={task.id}
                subtasks={task.subtasks}
                onMutated={invalidateTaskAndWorkspaceCaches}
              />

              <TaskCollaborationPanel
                workspaceId={workspaceId}
                taskId={task.id}
                comments={task.comments}
                activities={task.activities}
                currentUserId={currentUser?.id}
                isAdmin={isAdmin}
                onMutated={invalidateTaskAndWorkspaceCaches}
              />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
