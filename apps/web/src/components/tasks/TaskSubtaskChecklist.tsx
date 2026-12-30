import { normalizeSubtaskTitle, TASK_VALIDATION, type Subtask } from '@cadence/shared-types';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { isApiClientError } from '../../lib/api-error';
import { taskApi } from '../../lib/task-api';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { textInputClassName } from '../ui/input-styles';

export interface TaskSubtaskChecklistProps {
  workspaceId: string;
  taskId: string;
  subtasks: Subtask[];
  onMutated: () => void;
}

export function TaskSubtaskChecklist({
  workspaceId,
  taskId,
  subtasks,
  onMutated,
}: TaskSubtaskChecklistProps) {
  const [newTitle, setNewTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [busySubtaskId, setBusySubtaskId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const completedCount = subtasks.filter((s) => s.isCompleted).length;
  const progressPct =
    subtasks.length > 0 ? Math.round((completedCount / subtasks.length) * 100) : 0;

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault();
    const clean = normalizeSubtaskTitle(newTitle);
    if (!clean) {
      setErrorMessage(TASK_VALIDATION.subtask.requiredMessage);
      return;
    }
    if (clean.length > TASK_VALIDATION.subtask.maxLength) {
      setErrorMessage(TASK_VALIDATION.subtask.maxLengthMessage);
      return;
    }

    setErrorMessage(null);
    setIsAdding(true);

    try {
      await taskApi.addSubtask(workspaceId, taskId, { title: clean });
      setNewTitle('');
      onMutated();
    } catch (error) {
      setErrorMessage(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to add subtask.',
      );
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggle = async (subtask: Subtask) => {
    setErrorMessage(null);
    setBusySubtaskId(subtask.id);

    try {
      await taskApi.updateSubtask(workspaceId, taskId, subtask.id, {
        isCompleted: !subtask.isCompleted,
      });
      onMutated();
    } catch (error) {
      setErrorMessage(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to update subtask.',
      );
    } finally {
      setBusySubtaskId(null);
    }
  };

  const handleDelete = async (subtask: Subtask) => {
    setErrorMessage(null);
    setBusySubtaskId(subtask.id);

    try {
      await taskApi.deleteSubtask(workspaceId, taskId, subtask.id);
      onMutated();
    } catch (error) {
      setErrorMessage(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to delete subtask.',
      );
    } finally {
      setBusySubtaskId(null);
    }
  };

  return (
    <section aria-labelledby="task-subtasks-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h3
            id="task-subtasks-heading"
            className="text-sm font-semibold text-slate-900 dark:text-slate-100"
          >
            Subtasks
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {completedCount} of {subtasks.length} completed
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Subtasks completion"
          className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-indigo-600 transition-all dark:bg-indigo-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <AuthErrorBanner message={errorMessage} />

      {subtasks.length > 0 ? (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
          {subtasks.map((subtask) => {
            const isBusy = busySubtaskId === subtask.id;
            return (
              <li key={subtask.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={subtask.isCompleted}
                    disabled={isBusy}
                    aria-label={`Toggle subtask ${subtask.title}`}
                    onChange={() => void handleToggle(subtask)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700"
                  />
                  <span
                    className={`truncate ${
                      subtask.isCompleted
                        ? 'text-slate-400 line-through dark:text-slate-500'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {subtask.title}
                  </span>
                </label>

                <button
                  type="button"
                  disabled={isBusy}
                  aria-label={`Delete subtask ${subtask.title}`}
                  onClick={() => void handleDelete(subtask)}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      <form onSubmit={(event) => void handleAdd(event)} className="flex items-center gap-2">
        <label htmlFor="new-subtask-title" className="sr-only">
          New subtask title
        </label>
        <input
          id="new-subtask-title"
          type="text"
          value={newTitle}
          disabled={isAdding}
          placeholder="Add subtask…"
          onChange={(event) => {
            setNewTitle(event.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
          className={textInputClassName(false)}
        />
        <button
          type="submit"
          disabled={isAdding}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {isAdding ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Add</span>
        </button>
      </form>
    </section>
  );
}
