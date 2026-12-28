import type { WorkspaceDetail, WorkspaceSummary } from '@cadence/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { isApiClientError } from '../../lib/api-error';
import { workspaceApi } from '../../lib/workspace-api';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { textInputClassName } from '../ui/input-styles';

export interface WorkspaceDangerZoneCardProps {
  workspace: WorkspaceDetail;
}

export function WorkspaceDangerZoneCard({ workspace }: WorkspaceDangerZoneCardProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const activeWorkspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);
  const setActiveWorkspaceId = useWorkspaceStore((state) => state.setActiveWorkspaceId);

  const [modalOpen, setModalOpen] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!modalOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        setModalOpen(false);
        setConfirmSlug('');
        setDeleteError(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, isDeleting]);

  const closeModal = () => {
    if (isDeleting) return;
    setModalOpen(false);
    setConfirmSlug('');
    setDeleteError(null);
  };

  const isConfirmed = confirmSlug.trim() === workspace.slug;

  const handleDelete = async (event: FormEvent) => {
    event.preventDefault();
    if (!isConfirmed || isDeleting) return;

    setDeleteError(null);
    setIsDeleting(true);

    try {
      await workspaceApi.deleteWorkspace(workspace.id);
      queryClient.removeQueries({ queryKey: ['workspaces', workspace.id] });
      queryClient.setQueryData<WorkspaceSummary[]>(['workspaces'], (prev = []) =>
        prev.filter((ws) => ws.id !== workspace.id),
      );
      if (activeWorkspaceId === workspace.id) {
        setActiveWorkspaceId(null);
      }
      void queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setModalOpen(false);
      setConfirmSlug('');
      void navigate('/', { replace: true });
    } catch (error) {
      setDeleteError(
        isApiClientError(error) || error instanceof Error
          ? error.message
          : 'Unable to delete workspace.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <section
        aria-labelledby="workspace-danger-heading"
        className="rounded-xl border border-rose-200 bg-rose-50/40 p-6 dark:border-rose-900/60 dark:bg-rose-950/20"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="workspace-danger-heading"
              className="text-base font-semibold tracking-tight text-rose-700 dark:text-rose-400"
            >
              Danger Zone
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Permanently delete this workspace and all its sprints, tasks, and member access.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setConfirmSlug('');
              setModalOpen(true);
            }}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-rose-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-rose-700 dark:hover:bg-rose-500"
          >
            Delete workspace
          </button>
        </div>
      </section>

      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-workspace-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3
                    id="delete-workspace-title"
                    className="text-base font-semibold text-slate-900 dark:text-slate-100"
                  >
                    Delete workspace
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    This permanently deletes{' '}
                    <strong className="font-semibold">{workspace.name}</strong>. Type{' '}
                    <code className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {workspace.slug}
                    </code>{' '}
                    to confirm.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close delete workspace dialog"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={(event) => void handleDelete(event)} className="mt-5 space-y-4">
              <AuthErrorBanner message={deleteError} />

              <div>
                <label
                  htmlFor="confirm-delete-slug"
                  className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Workspace slug confirmation
                </label>
                <input
                  id="confirm-delete-slug"
                  type="text"
                  value={confirmSlug}
                  placeholder={workspace.slug}
                  disabled={isDeleting}
                  onChange={(event) => setConfirmSlug(event.target.value)}
                  className={`${textInputClassName(false)} font-mono`}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={closeModal}
                  className="inline-flex h-9 items-center rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isConfirmed || isDeleting}
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-rose-500"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Deleting…</span>
                    </>
                  ) : (
                    <span>Permanently delete</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
