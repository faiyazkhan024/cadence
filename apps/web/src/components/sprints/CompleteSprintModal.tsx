import type { CompleteSprintResponse, SprintSummary } from '@cadence/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { isApiClientError } from '../../lib/api-error';
import { sprintApi } from '../../lib/sprint-api';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';

export interface CompleteSprintModalProps {
  open: boolean;
  workspaceId: string;
  sprint: SprintSummary | null;
  plannedSprints: SprintSummary[];
  onClose: () => void;
  onCompleted?: (result: CompleteSprintResponse) => void;
}

export function CompleteSprintModal({
  open,
  workspaceId,
  sprint,
  plannedSprints,
  onClose,
  onCompleted,
}: CompleteSprintModalProps) {
  const queryClient = useQueryClient();
  const hasPlannedTargets = plannedSprints.length > 0;

  const [destinationOverride, setDestinationOverride] = useState<'sprint' | 'backlog' | null>(null);
  const [selectedTargetOverride, setSelectedTargetOverride] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const destinationMode: 'sprint' | 'backlog' = !hasPlannedTargets
    ? 'backlog'
    : (destinationOverride ?? 'sprint');

  const selectedTargetId = plannedSprints.some((p) => p.id === selectedTargetOverride)
    ? selectedTargetOverride
    : (plannedSprints[0]?.id ?? '');

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        setDestinationOverride(null);
        setSelectedTargetOverride('');
        setErrorMessage(null);
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open || !sprint) {
    return null;
  }

  const resetLocalState = () => {
    setDestinationOverride(null);
    setSelectedTargetOverride('');
    setErrorMessage(null);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetLocalState();
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const targetSprintId =
        destinationMode === 'sprint' && selectedTargetId ? selectedTargetId : null;
      const result = await sprintApi.completeSprint(workspaceId, sprint.id, {
        targetSprintId,
      });

      queryClient.setQueryData<SprintSummary[]>(
        ['workspaces', workspaceId, 'sprints'],
        (prev = []) => prev.map((item) => (item.id === result.sprint.id ? result.sprint : item)),
      );
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });

      resetLocalState();
      onCompleted?.(result);
      onClose();
    } catch (error) {
      setErrorMessage(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to complete sprint.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="complete-sprint-modal-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="complete-sprint-modal-title"
              className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Complete {sprint.name}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Review sprint progress and choose where any unfinished tasks should move.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close complete sprint dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5 space-y-5">
          <AuthErrorBanner message={errorMessage} />

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                {sprint.completedTasks}
              </p>
              <p className="mt-0.5 text-xs font-medium text-emerald-800/80 dark:text-emerald-200/80">
                Completed tasks
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">
                {sprint.incompleteTasks}
              </p>
              <p className="mt-0.5 text-xs font-medium text-amber-800/80 dark:text-amber-200/80">
                Incomplete tasks
              </p>
            </div>
          </div>

          <fieldset className="space-y-2.5">
            <legend className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Move unfinished tasks to
            </legend>

            <label
              className={`block cursor-pointer rounded-xl border p-3.5 transition-colors ${
                destinationMode === 'sprint' && hasPlannedTargets
                  ? 'border-indigo-600 bg-indigo-50/30 dark:border-indigo-500 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800'
              } ${!hasPlannedTargets ? 'cursor-not-allowed opacity-60' : ''}`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="rollover-destination"
                  value="sprint"
                  disabled={!hasPlannedTargets || isSubmitting}
                  checked={destinationMode === 'sprint'}
                  onChange={() => setDestinationOverride('sprint')}
                  className="h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Next planned sprint
                </span>
              </div>

              {hasPlannedTargets ? (
                <div className="mt-2.5 pl-6">
                  <label htmlFor="rollover-target-sprint" className="sr-only">
                    Target planned sprint
                  </label>
                  <select
                    id="rollover-target-sprint"
                    aria-label="Target planned sprint"
                    value={selectedTargetId}
                    disabled={destinationMode !== 'sprint' || isSubmitting}
                    onChange={(event) => setSelectedTargetOverride(event.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {plannedSprints.map((planned) => (
                      <option key={planned.id} value={planned.id}>
                        {planned.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="mt-1 pl-6 text-xs text-slate-500 dark:text-slate-400">
                  No planned sprints available.
                </p>
              )}
            </label>

            <label
              className={`block cursor-pointer rounded-xl border p-3.5 transition-colors ${
                destinationMode === 'backlog'
                  ? 'border-indigo-600 bg-indigo-50/30 dark:border-indigo-500 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="radio"
                  name="rollover-destination"
                  value="backlog"
                  disabled={isSubmitting}
                  checked={destinationMode === 'backlog'}
                  onChange={() => setDestinationOverride('backlog')}
                  className="mt-0.5 h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                    Workspace Backlog
                  </span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Unassign from sprint so tasks return to backlog triage.
                  </span>
                </div>
              </div>
            </label>
          </fieldset>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-indigo-500"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Completing…</span>
                </>
              ) : (
                <span>Complete sprint</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
