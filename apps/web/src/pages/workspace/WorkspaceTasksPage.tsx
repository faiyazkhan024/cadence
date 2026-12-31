import {
  TASK_FILTER_TOKENS,
  TASK_QUERY_DEFAULTS,
  TASK_STATUS,
  WORKSPACE_ROLE,
  type PaginatedTasksResponse,
  type TaskDetail,
  type TaskSortField,
  type TaskStatus,
  type TaskSummary,
  type UpdateTaskRequest,
} from '@cadence/shared-types';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { KanbanSquare, Plus, Table2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AuthErrorBanner } from '../../components/auth/AuthErrorBanner';
import { useAppShellContext } from '../../components/layout/app-shell.context';
import { KanbanBoard } from '../../components/tasks/KanbanBoard';
import { applyOptimisticTaskMove } from '../../components/tasks/kanban-utils';
import { TaskDataTable } from '../../components/tasks/TaskDataTable';
import { TaskDetailDrawer } from '../../components/tasks/TaskDetailDrawer';
import { TaskFilterBar } from '../../components/tasks/TaskFilterBar';
import { TaskFormModal } from '../../components/tasks/TaskFormModal';
import { SuccessPill } from '../../components/ui/SuccessPill';
import { isApiClientError } from '../../lib/api-error';
import { sprintApi } from '../../lib/sprint-api';
import { taskApi } from '../../lib/task-api';
import {
  buildSearchParamsFromTaskState,
  hasActiveTaskFilters,
  parseTaskStateFromSearchParams,
  toListTasksQuery,
  type WorkspaceTasksUrlState,
} from '../../lib/task-filter-url';
import { TASK_STATUS_LABELS } from '../../lib/task-schemas';
import { workspaceApi } from '../../lib/workspace-api';

export function WorkspaceTasksPage() {
  const { activeWorkspace } = useAppShellContext();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const workspaceId = activeWorkspace?.id;
  const state = parseTaskStateFromSearchParams(searchParams);
  const queryArgs = toListTasksQuery(state);

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    task: TaskSummary | TaskDetail | null;
    defaultStatus?: TaskStatus;
  }>({ open: false, task: null });
  const [drawerTaskId, setDrawerTaskId] = useState<string | null>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const patchUrlState = useCallback(
    (patch: Partial<WorkspaceTasksUrlState>, resetPage = false) => {
      const nextState: WorkspaceTasksUrlState = {
        ...parseTaskStateFromSearchParams(searchParams),
        ...patch,
        ...(resetPage ? { page: TASK_QUERY_DEFAULTS.page } : {}),
      };
      setSearchParams(buildSearchParamsFromTaskState(nextState), { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const clearFilters = useCallback(() => {
    const current = parseTaskStateFromSearchParams(searchParams);
    setSearchParams(
      buildSearchParamsFromTaskState({
        ...current,
        search: '',
        status: [],
        priority: [],
        category: [],
        sprintId: '',
        assigneeId: '',
        tag: '',
        includeArchived: false,
        page: TASK_QUERY_DEFAULTS.page,
      }),
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  const tasksQuery = useQuery({
    queryKey: ['workspaces', workspaceId, 'tasks', queryArgs],
    queryFn: () => taskApi.listTasks(workspaceId!, queryArgs),
    enabled: Boolean(workspaceId),
    placeholderData: keepPreviousData,
  });

  const sprintsQuery = useQuery({
    queryKey: ['workspaces', workspaceId, 'sprints'],
    queryFn: () => sprintApi.listSprints(workspaceId!),
    enabled: Boolean(workspaceId),
  });

  const workspaceDetailQuery = useQuery({
    queryKey: ['workspaces', workspaceId],
    queryFn: () => workspaceApi.getWorkspace(workspaceId!),
    enabled: Boolean(workspaceId),
  });

  if (!activeWorkspace || !workspaceId) {
    return null;
  }

  const tasks = tasksQuery.data?.items ?? [];
  const meta = tasksQuery.data?.meta ?? {
    page: state.page,
    limit: state.limit,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  };
  const sprints = sprintsQuery.data ?? [];
  const members = workspaceDetailQuery.data?.members ?? [];
  const isAdmin = activeWorkspace.role === WORKSPACE_ROLE.ADMIN;
  const filtersActive = hasActiveTaskFilters(state);

  const handleSort = (field: TaskSortField) => {
    if (state.sortBy === field) {
      patchUrlState({ sortOrder: state.sortOrder === 'asc' ? 'desc' : 'asc' }, false);
    } else {
      const initialOrder =
        field === 'createdAt' || field === 'estimatedHours' || field === 'actualHours'
          ? 'desc'
          : 'asc';
      patchUrlState({ sortBy: field, sortOrder: initialOrder }, true);
    }
  };

  const handleInlineUpdate = async (taskId: string, patch: UpdateTaskRequest) => {
    setActionError(null);
    setStatusMessage(null);
    setUpdatingTaskId(taskId);

    try {
      await taskApi.updateTask(workspaceId, taskId, patch);
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });
    } catch (error) {
      setActionError(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to update task.',
      );
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleToggleArchive = async (task: TaskSummary) => {
    setActionError(null);
    setStatusMessage(null);
    setUpdatingTaskId(task.id);

    try {
      if (task.isArchived) {
        await taskApi.restoreTask(workspaceId, task.id);
        setStatusMessage(`Restored ${task.title}`);
      } else {
        await taskApi.archiveTask(workspaceId, task.id);
        setStatusMessage(`Archived ${task.title}`);
      }
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });
    } catch (error) {
      setActionError(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to update archive state.',
      );
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleMoveBoardTask = async (
    taskId: string,
    targetStatus: TaskStatus,
    targetPosition: number,
  ) => {
    setActionError(null);
    setStatusMessage(null);
    setUpdatingTaskId(taskId);

    const queryKey = ['workspaces', workspaceId, 'tasks', queryArgs] as const;
    const previousData = queryClient.getQueryData<PaginatedTasksResponse>(queryKey);
    const movedTask = previousData?.items.find((item) => item.id === taskId);

    if (previousData) {
      queryClient.setQueryData<PaginatedTasksResponse>(queryKey, {
        ...previousData,
        items: applyOptimisticTaskMove(previousData.items, taskId, targetStatus, targetPosition),
      });
    }

    try {
      const result = await taskApi.moveTask(workspaceId, taskId, {
        status: targetStatus,
        position: targetPosition,
      });
      if (movedTask && movedTask.status !== targetStatus) {
        setStatusMessage(`Moved "${result.task.title}" to ${TASK_STATUS_LABELS[targetStatus]}`);
      }
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });
    } catch (error) {
      if (previousData) {
        queryClient.setQueryData(queryKey, previousData);
      }
      setActionError(
        isApiClientError(error) || error instanceof Error ? error.message : 'Unable to move task.',
      );
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const defaultModalSprintId =
    state.sprintId && state.sprintId !== TASK_FILTER_TOKENS.BACKLOG_SPRINT ? state.sprintId : null;

  return (
    <div
      className={`${state.view === 'board' ? 'max-w-full' : 'max-w-6xl'} mx-auto space-y-5 py-2`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Tasks & Board
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {activeWorkspace.name} · {meta.total} {meta.total === 1 ? 'task' : 'tasks'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SuccessPill message={statusMessage} />

          <div
            role="group"
            aria-label="Workspace view switcher"
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => patchUrlState({ view: 'table' }, false)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                state.view === 'table'
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => patchUrlState({ view: 'board' }, false)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                state.view === 'board'
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              <KanbanSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Board</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setFormModalState({ open: true, task: null });
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 dark:hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New task</span>
          </button>
        </div>
      </div>

      <TaskFilterBar
        state={state}
        sprints={sprints}
        members={members}
        onPatchState={patchUrlState}
        onClearFilters={clearFilters}
      />

      <AuthErrorBanner message={actionError} />

      {tasksQuery.isPending && !tasksQuery.data ? (
        state.view === 'board' ? (
          <div aria-label="Loading Kanban board" className="flex gap-4 overflow-x-auto pb-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-72 w-72 shrink-0 animate-pulse rounded-xl border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-900/60"
              />
            ))}
          </div>
        ) : (
          <div
            aria-label="Loading tasks"
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="h-8 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-12 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-12 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
        )
      ) : tasksQuery.isError && !tasksQuery.data ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <AuthErrorBanner
            message={
              tasksQuery.error instanceof Error ? tasksQuery.error.message : 'Unable to load tasks.'
            }
          />
          <button
            type="button"
            onClick={() => void tasksQuery.refetch()}
            className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      ) : tasks.length === 0 && (state.view === 'table' || filtersActive) ? (
        <section className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {filtersActive ? 'No tasks match your filters' : 'No tasks yet'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {filtersActive
              ? 'Try clearing or adjusting your active search and filter criteria.'
              : `Create your first task in ${activeWorkspace.name} to start tracking sprint work.`}
          </p>
          {filtersActive ? (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex h-9 items-center rounded-lg border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Clear filters
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setFormModalState({ open: true, task: null })}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create first task</span>
            </button>
          )}
        </section>
      ) : state.view === 'board' ? (
        <KanbanBoard
          tasks={tasks}
          totalTasks={meta.total}
          movingTaskId={updatingTaskId}
          onSelectTask={(taskId) => setDrawerTaskId(taskId)}
          onQuickAdd={(status) => {
            setActionError(null);
            setFormModalState({ open: true, task: null, defaultStatus: status });
          }}
          onMoveTask={(taskId, targetStatus, targetPosition) =>
            void handleMoveBoardTask(taskId, targetStatus, targetPosition)
          }
        />
      ) : (
        <TaskDataTable
          tasks={tasks}
          meta={meta}
          sortBy={state.sortBy}
          sortOrder={state.sortOrder}
          updatingTaskId={updatingTaskId}
          onSort={handleSort}
          onPageChange={(nextPage) => patchUrlState({ page: nextPage }, false)}
          onLimitChange={(nextLimit) => patchUrlState({ limit: nextLimit }, true)}
          onSelectTask={(taskId) => setDrawerTaskId(taskId)}
          onEditTask={(task) => setFormModalState({ open: true, task })}
          onInlineUpdate={(taskId, patch) => void handleInlineUpdate(taskId, patch)}
          onToggleArchive={(task) => void handleToggleArchive(task)}
        />
      )}

      <TaskFormModal
        open={formModalState.open}
        workspaceId={workspaceId}
        task={formModalState.task}
        defaultStatus={formModalState.defaultStatus ?? TASK_STATUS.BACKLOG}
        defaultSprintId={defaultModalSprintId}
        onClose={() => setFormModalState({ open: false, task: null })}
        onSaved={(saved, mode) => {
          setStatusMessage(mode === 'edit' ? `Updated ${saved.title}` : `Created ${saved.title}`);
        }}
      />

      <TaskDetailDrawer
        open={Boolean(drawerTaskId)}
        workspaceId={workspaceId}
        taskId={drawerTaskId}
        isAdmin={isAdmin}
        onClose={() => setDrawerTaskId(null)}
        onEditTask={(detail) => setFormModalState({ open: true, task: detail })}
        onDeleted={() => setStatusMessage('Task deleted')}
      />
    </div>
  );
}
