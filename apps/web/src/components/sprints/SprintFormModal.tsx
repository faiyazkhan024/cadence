import {
  normalizeSprintGoal,
  normalizeSprintName,
  type SprintSummary,
} from '@cadence/shared-types';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { applyServerFormErrors } from '../../lib/form-errors';
import { sprintApi } from '../../lib/sprint-api';
import {
  sprintFormSchema,
  toDateInputValue,
  toIsoDateOrNull,
  type SprintFormValues,
} from '../../lib/sprint-schemas';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { FormField } from '../ui/FormField';
import { textInputClassName } from '../ui/input-styles';

export interface SprintFormModalProps {
  open: boolean;
  workspaceId: string;
  sprint: SprintSummary | null;
  onClose: () => void;
  onSaved?: (sprint: SprintSummary, mode: 'create' | 'edit') => void;
}

export function SprintFormModal({
  open,
  workspaceId,
  sprint,
  onClose,
  onSaved,
}: SprintFormModalProps) {
  const queryClient = useQueryClient();
  const [bannerError, setBannerError] = useState<string | null>(null);
  const isEditing = Boolean(sprint);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SprintFormValues>({
    resolver: zodResolver(sprintFormSchema),
    values: {
      name: sprint?.name ?? '',
      goal: sprint?.goal ?? '',
      startDate: toDateInputValue(sprint?.startDate),
      endDate: toDateInputValue(sprint?.endDate),
    },
  });

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        setBannerError(null);
        reset();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isSubmitting, reset, onClose]);

  if (!open) {
    return null;
  }

  const handleClose = () => {
    if (isSubmitting) return;
    setBannerError(null);
    reset();
    onClose();
  };

  const onSubmit = async (values: SprintFormValues) => {
    setBannerError(null);

    try {
      const payload = {
        name: normalizeSprintName(values.name),
        goal: normalizeSprintGoal(values.goal),
        startDate: toIsoDateOrNull(values.startDate),
        endDate: toIsoDateOrNull(values.endDate),
      };

      const saved = sprint
        ? await sprintApi.updateSprint(workspaceId, sprint.id, payload)
        : await sprintApi.createSprint(workspaceId, payload);

      queryClient.setQueryData<SprintSummary[]>(
        ['workspaces', workspaceId, 'sprints'],
        (prev = []) => {
          if (sprint) {
            return prev.map((item) => (item.id === saved.id ? saved : item));
          }
          return [...prev, saved];
        },
      );
      void queryClient.invalidateQueries({ queryKey: ['workspaces', workspaceId, 'sprints'] });

      reset();
      onSaved?.(saved, isEditing ? 'edit' : 'create');
      onClose();
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, [
        'name',
        'goal',
        'startDate',
        'endDate',
      ]);
      setBannerError(topLevelError || null);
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
        aria-labelledby="sprint-form-modal-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="sprint-form-modal-title"
              className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {isEditing ? 'Edit sprint' : 'Create sprint'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isEditing
                ? 'Update the sprint name, goal, or scheduled dates.'
                : 'Plan a new cycle for your workspace tasks and team velocity.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close sprint dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          <AuthErrorBanner message={bannerError} />

          <FormField id="sprint-name" label="Sprint name" error={errors.name?.message}>
            <input
              id="sprint-name"
              type="text"
              placeholder="Sprint 14 — Checkout v2"
              disabled={isSubmitting}
              aria-invalid={errors.name ? 'true' : undefined}
              aria-describedby={errors.name ? 'sprint-name-error' : undefined}
              className={textInputClassName(Boolean(errors.name))}
              {...register('name')}
            />
          </FormField>

          <FormField id="sprint-goal" label="Goal (optional)" error={errors.goal?.message}>
            <textarea
              id="sprint-goal"
              rows={3}
              placeholder="Complete payment gateway migration and checkout QA."
              disabled={isSubmitting}
              aria-invalid={errors.goal ? 'true' : undefined}
              aria-describedby={errors.goal ? 'sprint-goal-error' : undefined}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                errors.goal
                  ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-500/20 dark:border-slate-700 dark:focus:border-indigo-500'
              } disabled:cursor-not-allowed disabled:opacity-60`}
              {...register('goal')}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="sprint-start-date"
              label="Start date (optional)"
              error={errors.startDate?.message}
            >
              <input
                id="sprint-start-date"
                type="date"
                disabled={isSubmitting}
                aria-invalid={errors.startDate ? 'true' : undefined}
                aria-describedby={errors.startDate ? 'sprint-start-date-error' : undefined}
                className={textInputClassName(Boolean(errors.startDate))}
                {...register('startDate')}
              />
            </FormField>

            <FormField
              id="sprint-end-date"
              label="End date (optional)"
              error={errors.endDate?.message}
            >
              <input
                id="sprint-end-date"
                type="date"
                disabled={isSubmitting}
                aria-invalid={errors.endDate ? 'true' : undefined}
                aria-describedby={errors.endDate ? 'sprint-end-date-error' : undefined}
                className={textInputClassName(Boolean(errors.endDate))}
                {...register('endDate')}
              />
            </FormField>
          </div>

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
                  <span>{isEditing ? 'Saving…' : 'Creating…'}</span>
                </>
              ) : (
                <span>{isEditing ? 'Save changes' : 'Create sprint'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
