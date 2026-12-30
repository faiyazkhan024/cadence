import {
  normalizeWorkspaceName,
  normalizeWorkspaceSlug,
  slugifyWorkspaceName,
  type WorkspaceDetail,
  type WorkspaceSummary,
} from '@cadence/shared-types';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { applyServerFormErrors } from '../../lib/form-errors';
import { workspaceApi } from '../../lib/workspace-api';
import { createWorkspaceSchema, type CreateWorkspaceFormValues } from '../../lib/workspace-schemas';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { FormField } from '../ui/FormField';
import { textInputClassName } from '../ui/input-styles';

export interface CreateWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (workspace: WorkspaceDetail) => void;
}

export function CreateWorkspaceModal({ open, onClose, onCreated }: CreateWorkspaceModalProps) {
  const queryClient = useQueryClient();
  const setActiveWorkspaceId = useWorkspaceStore((state) => state.setActiveWorkspaceId);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateWorkspaceFormValues>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
    },
  });

  const watchedName = useWatch({ control, name: 'name', defaultValue: '' });
  const suggestedSlug = slugifyWorkspaceName(watchedName) || 'core-platform';

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open) {
    return null;
  }

  const handleClose = () => {
    if (isSubmitting) return;
    setBannerError(null);
    reset();
    onClose();
  };

  const onSubmit = async (values: CreateWorkspaceFormValues) => {
    setBannerError(null);
    try {
      const normalizedSlug = normalizeWorkspaceSlug(values.slug);
      const created = await workspaceApi.createWorkspace({
        name: normalizeWorkspaceName(values.name),
        ...(normalizedSlug ? { slug: normalizedSlug } : {}),
        description: values.description.trim() || null,
      });

      const summary: WorkspaceSummary = {
        id: created.id,
        name: created.name,
        slug: created.slug,
        description: created.description,
        createdById: created.createdById,
        role: created.role,
        memberCount: created.memberCount,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      };

      queryClient.setQueryData<WorkspaceSummary[]>(['workspaces'], (prev = []) => [
        ...prev,
        summary,
      ]);
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });

      setActiveWorkspaceId(created.id);
      reset();
      onCreated?.(created);
      onClose();
    } catch (error) {
      const topLevelError = applyServerFormErrors(error, setError, ['name', 'slug', 'description']);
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
        aria-labelledby="create-workspace-title"
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="create-workspace-title"
              className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100"
            >
              Create workspace
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Set up a new project workspace for your sprints, tasks, and team members.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close create workspace dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          <AuthErrorBanner message={bannerError} />

          <FormField id="workspace-name" label="Workspace name" error={errors.name?.message}>
            <input
              id="workspace-name"
              type="text"
              placeholder="Core Platform"
              disabled={isSubmitting}
              aria-invalid={errors.name ? 'true' : undefined}
              aria-describedby={errors.name ? 'workspace-name-error' : undefined}
              className={textInputClassName(Boolean(errors.name))}
              {...register('name')}
            />
          </FormField>

          <FormField id="workspace-slug" label="Slug (optional)" error={errors.slug?.message}>
            <input
              id="workspace-slug"
              type="text"
              placeholder={suggestedSlug}
              disabled={isSubmitting}
              aria-invalid={errors.slug ? 'true' : undefined}
              aria-describedby={errors.slug ? 'workspace-slug-error' : undefined}
              className={`${textInputClassName(Boolean(errors.slug))} font-mono`}
              {...register('slug')}
            />
          </FormField>

          <FormField
            id="workspace-description"
            label="Description (optional)"
            error={errors.description?.message}
          >
            <textarea
              id="workspace-description"
              rows={3}
              placeholder="Engineering sprints, backlog triage, and release tracking."
              disabled={isSubmitting}
              aria-invalid={errors.description ? 'true' : undefined}
              aria-describedby={errors.description ? 'workspace-description-error' : undefined}
              className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                errors.description
                  ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-500/20 dark:border-slate-700 dark:focus:border-indigo-500'
              } disabled:cursor-not-allowed disabled:opacity-60`}
              {...register('description')}
            />
          </FormField>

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
                  <span>Creating…</span>
                </>
              ) : (
                <span>Create workspace</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
