import {
  normalizeWorkspaceName,
  normalizeWorkspaceSlug,
  type WorkspaceDetail,
  type WorkspaceSummary,
} from '@cadence/shared-types';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Info, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { applyServerFormErrors } from '../../lib/form-errors';
import { workspaceApi } from '../../lib/workspace-api';
import { updateWorkspaceSchema, type UpdateWorkspaceFormValues } from '../../lib/workspace-schemas';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { FormField } from '../ui/FormField';
import { SuccessPill } from '../ui/SuccessPill';
import { textInputClassName } from '../ui/input-styles';

export interface WorkspaceGeneralCardProps {
  workspace: WorkspaceDetail;
  isAdmin: boolean;
}

export function WorkspaceGeneralCard({ workspace, isAdmin }: WorkspaceGeneralCardProps) {
  const queryClient = useQueryClient();
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<UpdateWorkspaceFormValues>({
    resolver: zodResolver(updateWorkspaceSchema),
    values: {
      name: workspace.name,
      slug: workspace.slug,
      description: workspace.description ?? '',
    },
  });

  const onSubmit = async (values: UpdateWorkspaceFormValues) => {
    if (!isAdmin) return;
    setBannerError(null);
    setSuccessMessage(null);

    try {
      const updated = await workspaceApi.updateWorkspace(workspace.id, {
        name: normalizeWorkspaceName(values.name),
        slug: normalizeWorkspaceSlug(values.slug),
        description: values.description.trim() || null,
      });

      queryClient.setQueryData(['workspaces', workspace.id], updated);
      queryClient.setQueryData<WorkspaceSummary[]>(['workspaces'], (prev = []) =>
        prev.map((item) =>
          item.id === updated.id
            ? {
                ...item,
                name: updated.name,
                slug: updated.slug,
                description: updated.description,
                updatedAt: updated.updatedAt,
              }
            : item,
        ),
      );
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });

      reset({
        name: updated.name,
        slug: updated.slug,
        description: updated.description ?? '',
      });
      setSuccessMessage('Changes saved');
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, ['name', 'slug', 'description']);
      setBannerError(topLevelError || null);
    }
  };

  const fieldsDisabled = !isAdmin || isSubmitting;

  return (
    <section
      aria-labelledby="workspace-general-heading"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div>
        <h2
          id="workspace-general-heading"
          className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          General Details
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Update the workspace name, URL slug, and summary shown across Cadence.
        </p>
      </div>

      {!isAdmin ? (
        <div
          role="note"
          className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400"
        >
          <Info className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>Read-only — only workspace admins can edit settings or manage members.</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
        <AuthErrorBanner message={bannerError} />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="ws-settings-name" label="Workspace name" error={errors.name?.message}>
            <input
              id="ws-settings-name"
              type="text"
              disabled={fieldsDisabled}
              aria-invalid={errors.name ? 'true' : undefined}
              aria-describedby={errors.name ? 'ws-settings-name-error' : undefined}
              className={textInputClassName(Boolean(errors.name))}
              {...register('name')}
            />
          </FormField>

          <FormField id="ws-settings-slug" label="Slug" error={errors.slug?.message}>
            <input
              id="ws-settings-slug"
              type="text"
              disabled={fieldsDisabled}
              aria-invalid={errors.slug ? 'true' : undefined}
              aria-describedby={errors.slug ? 'ws-settings-slug-error' : undefined}
              className={`${textInputClassName(Boolean(errors.slug))} font-mono`}
              {...register('slug')}
            />
          </FormField>
        </div>

        <FormField
          id="ws-settings-description"
          label="Description"
          error={errors.description?.message}
        >
          <textarea
            id="ws-settings-description"
            rows={3}
            placeholder="Engineering sprints, backlog triage, and release tracking."
            disabled={fieldsDisabled}
            aria-invalid={errors.description ? 'true' : undefined}
            aria-describedby={errors.description ? 'ws-settings-description-error' : undefined}
            className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
              errors.description
                ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-500/20 dark:border-slate-700 dark:focus:border-indigo-500'
            } disabled:cursor-not-allowed disabled:opacity-60`}
            {...register('description')}
          />
        </FormField>

        {isAdmin ? (
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <div>
              <SuccessPill message={successMessage} />
            </div>
            <button
              type="submit"
              disabled={!isDirty || isSubmitting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-indigo-500"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving…</span>
                </>
              ) : (
                <span>Save changes</span>
              )}
            </button>
          </div>
        ) : null}
      </form>
    </section>
  );
}
