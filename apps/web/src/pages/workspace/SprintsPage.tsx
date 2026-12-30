import { SPRINT_STATUS, type SprintSummary } from '@cadence/shared-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, CheckCircle2, Loader2, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AuthErrorBanner } from '../../components/auth/AuthErrorBanner';
import { useAppShellContext } from '../../components/layout/app-shell.context';
import { CompleteSprintModal } from '../../components/sprints/CompleteSprintModal';
import { SprintFormModal } from '../../components/sprints/SprintFormModal';
import { SuccessPill } from '../../components/ui/SuccessPill';
import { isApiClientError } from '../../lib/api-error';
import { sprintApi } from '../../lib/sprint-api';

function formatSprintDateRange(startDate: string | null, endDate: string | null): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  if (startDate && endDate) {
    return `${formatter.format(new Date(startDate))} – ${formatter.format(new Date(endDate))}`;
  }
  if (startDate) {
    return `Starts ${formatter.format(new Date(startDate))}`;
  }
  if (endDate) {
    return `Ends ${formatter.format(new Date(endDate))}`;
  }
  return 'Dates not set';
}

export function SprintsPage() {
  const { activeWorkspace } = useAppShellContext();
  const queryClient = useQueryClient();

  const workspaceId = activeWorkspace?.id;

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    sprint: SprintSummary | null;
  }>({ open: false, sprint: null });
  const [completeModalSprint, setCompleteModalSprint] = useState<SprintSummary | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activatingSprintId, setActivatingSprintId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingSprintId, setDeletingSprintId] = useState<string | null>(null);

  const {
    data: sprints = [],
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['workspaces', workspaceId, 'sprints'],
    queryFn: () => sprintApi.listSprints(workspaceId!),
    enabled: Boolean(workspaceId),
  });

  if (!activeWorkspace || !workspaceId) {
    return null;
  }

  const activeSprint = sprints.find((s) => s.status === SPRINT_STATUS.ACTIVE) ?? null;
  const plannedSprints = sprints.filter((s) => s.status === SPRINT_STATUS.PLANNED);
  const completedSprints = sprints.filter((s) => s.status === SPRINT_STATUS.COMPLETED);

  const handleActivateSprint = async (sprint: SprintSummary) => {
    setActionError(null);
    setStatusMessage(null);
    setActivatingSprintId(sprint.id);

    try {
      const updated = await sprintApi.activateSprint(workspaceId, sprint.id);
      queryClient.setQueryData<SprintSummary[]>(
        ['workspaces', workspaceId, 'sprints'],
        (prev = []) => prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });
      setStatusMessage(`${updated.name} is now active`);
    } catch (err) {
      setActionError(
        isApiClientError(err) || err instanceof Error ? err.message : 'Unable to start sprint.',
      );
    } finally {
      setActivatingSprintId(null);
    }
  };

  const handleDeleteSprint = async (sprint: SprintSummary) => {
    setActionError(null);
    setStatusMessage(null);
    setDeletingSprintId(sprint.id);

    try {
      await sprintApi.deleteSprint(workspaceId, sprint.id);
      setConfirmDeleteId(null);
      queryClient.setQueryData<SprintSummary[]>(
        ['workspaces', workspaceId, 'sprints'],
        (prev = []) => prev.filter((item) => item.id !== sprint.id),
      );
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });
      setStatusMessage(`Deleted ${sprint.name}`);
    } catch (err) {
      setConfirmDeleteId(null);
      setActionError(
        isApiClientError(err) || err instanceof Error ? err.message : 'Unable to delete sprint.',
      );
    } finally {
      setDeletingSprintId(null);
    }
  };

  const activeProgressPct =
    activeSprint && activeSprint.totalTasks > 0
      ? Math.round((activeSprint.completedTasks / activeSprint.totalTasks) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Sprints
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Plan cycles, activate your current sprint, and roll over unfinished work.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <SuccessPill message={statusMessage} />
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setFormModalState({ open: true, sprint: null });
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 dark:hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New sprint</span>
          </button>
        </div>
      </div>

      <AuthErrorBanner message={actionError} />

      {isPending && sprints.length === 0 ? (
        <div aria-label="Loading sprints" className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
          <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        </div>
      ) : isError && sprints.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <AuthErrorBanner
            message={error instanceof Error ? error.message : 'Unable to load sprints.'}
          />
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      ) : sprints.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <CalendarRange className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            No sprints yet
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create your first sprint cycle to organize upcoming tasks for {activeWorkspace.name}.
          </p>
          <button
            type="button"
            onClick={() => setFormModalState({ open: true, sprint: null })}
            className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 dark:hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create first sprint</span>
          </button>
        </section>
      ) : (
        <div className="space-y-6">
          <section aria-labelledby="active-sprint-heading">
            {activeSprint ? (
              <div className="rounded-xl border-2 border-indigo-200 bg-white p-6 shadow-xs dark:border-indigo-900/70 dark:bg-slate-900">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                          aria-hidden="true"
                        />
                        <span>Active</span>
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {formatSprintDateRange(activeSprint.startDate, activeSprint.endDate)}
                      </span>
                    </div>

                    <h2
                      id="active-sprint-heading"
                      className="mt-2.5 text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
                    >
                      {activeSprint.name}
                    </h2>
                    {activeSprint.goal ? (
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        {activeSprint.goal}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setFormModalState({ open: true, sprint: activeSprint });
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setCompleteModalSprint(activeSprint);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white shadow-xs transition-colors hover:bg-emerald-700 dark:hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Complete sprint</span>
                    </button>
                  </div>
                </div>

                <div className="mt-5">
                  <div
                    role="progressbar"
                    aria-valuenow={activeProgressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Active sprint completion"
                    className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  >
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500"
                      style={{ width: `${activeProgressPct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {activeSprint.completedTasks} of {activeSprint.totalTasks} tasks completed ·{' '}
                    {activeSprint.incompleteTasks} remaining
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <h2
                  id="active-sprint-heading"
                  className="font-medium text-slate-900 dark:text-slate-200"
                >
                  No active sprint
                </h2>
                <p className="mt-0.5 text-xs">
                  Start one of your planned sprints below or create a new cycle.
                </p>
              </div>
            )}
          </section>

          <section aria-labelledby="planned-sprints-heading" className="space-y-3">
            <h2
              id="planned-sprints-heading"
              className="text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Planned ({plannedSprints.length})
            </h2>

            {plannedSprints.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                No planned sprints queued.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {plannedSprints.map((sprint) => {
                  const isActivating = activatingSprintId === sprint.id;
                  const isDeleting = deletingSprintId === sprint.id;
                  const isConfirming = confirmDeleteId === sprint.id;
                  const startBlocked = Boolean(activeSprint);

                  return (
                    <li
                      key={sprint.id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {sprint.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {formatSprintDateRange(sprint.startDate, sprint.endDate)}
                          {sprint.goal ? ` · ${sprint.goal}` : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={startBlocked || isActivating}
                          title={startBlocked ? 'Complete the active sprint first' : undefined}
                          onClick={() => void handleActivateSprint(sprint)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-200 px-3 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                        >
                          {isActivating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Start sprint</span>
                        </button>

                        <button
                          type="button"
                          aria-label={`Edit ${sprint.name}`}
                          onClick={() => {
                            setActionError(null);
                            setFormModalState({ open: true, sprint });
                          }}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteSprint(sprint)}
                              className="inline-flex h-9 items-center rounded-lg bg-rose-600 px-2.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete ${sprint.name}`}
                            onClick={() => {
                              setActionError(null);
                              setConfirmDeleteId(sprint.id);
                            }}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="completed-sprints-heading" className="space-y-3">
            <h2
              id="completed-sprints-heading"
              className="text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Completed ({completedSprints.length})
            </h2>

            {completedSprints.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                No completed sprints yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {completedSprints.map((sprint) => {
                  const isDeleting = deletingSprintId === sprint.id;
                  const isConfirming = confirmDeleteId === sprint.id;

                  return (
                    <li
                      key={sprint.id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {sprint.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{formatSprintDateRange(sprint.startDate, sprint.endDate)}</span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            <span>Completed</span>
                          </span>
                          <span>
                            {sprint.completedTasks} / {sprint.totalTasks} tasks completed
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-2">
                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void handleDeleteSprint(sprint)}
                              className="inline-flex h-9 items-center rounded-lg bg-rose-600 px-2.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete ${sprint.name}`}
                            onClick={() => {
                              setActionError(null);
                              setConfirmDeleteId(sprint.id);
                            }}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-900/60 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      <SprintFormModal
        open={formModalState.open}
        workspaceId={workspaceId}
        sprint={formModalState.sprint}
        onClose={() => setFormModalState({ open: false, sprint: null })}
        onSaved={(saved, mode) => {
          setStatusMessage(mode === 'edit' ? `Updated ${saved.name}` : `Created ${saved.name}`);
        }}
      />

      <CompleteSprintModal
        key={completeModalSprint?.id ?? 'closed'}
        open={Boolean(completeModalSprint)}
        workspaceId={workspaceId}
        sprint={completeModalSprint}
        plannedSprints={plannedSprints}
        onClose={() => setCompleteModalSprint(null)}
        onCompleted={(result) => {
          setStatusMessage(
            result.rolledOverTaskCount > 0
              ? `Completed ${result.sprint.name} (${result.rolledOverTaskCount} rolled over)`
              : `Completed ${result.sprint.name}`,
          );
        }}
      />
    </div>
  );
}
