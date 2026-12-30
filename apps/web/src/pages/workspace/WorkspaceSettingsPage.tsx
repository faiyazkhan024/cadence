import { WORKSPACE_ROLE } from '@cadence/shared-types';
import { useQuery } from '@tanstack/react-query';
import { AuthErrorBanner } from '../../components/auth/AuthErrorBanner';
import { useAppShellContext } from '../../components/layout/app-shell.context';
import { WorkspaceDangerZoneCard } from '../../components/workspaces/WorkspaceDangerZoneCard';
import { WorkspaceGeneralCard } from '../../components/workspaces/WorkspaceGeneralCard';
import { WorkspaceMembersCard } from '../../components/workspaces/WorkspaceMembersCard';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuthStore } from '../../stores/auth.store';

export function WorkspaceSettingsPage() {
  const { activeWorkspace } = useAppShellContext();
  const currentUser = useAuthStore((state) => state.user);

  const workspaceId = activeWorkspace?.id;

  const {
    data: workspaceDetail,
    isPending,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['workspaces', workspaceId],
    queryFn: () => workspaceApi.getWorkspace(workspaceId!),
    enabled: Boolean(workspaceId),
  });

  if (!activeWorkspace) {
    return null;
  }

  const effectiveRole = workspaceDetail?.role ?? activeWorkspace.role;
  const isAdmin = effectiveRole === WORKSPACE_ROLE.ADMIN;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Workspace Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage workspace details, team members, and access roles.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium capitalize ${
            isAdmin
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${isAdmin ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-slate-400'}`}
            aria-hidden="true"
          />
          <span>{effectiveRole}</span>
        </span>
      </div>

      {isPending && !workspaceDetail ? (
        <div aria-label="Loading workspace settings" className="space-y-6">
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="h-5 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            </div>
            <div className="h-24 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
          </section>
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="h-5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
          </section>
        </div>
      ) : isError && !workspaceDetail ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <AuthErrorBanner
            message={error instanceof Error ? error.message : 'Unable to load workspace settings.'}
          />
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      ) : workspaceDetail ? (
        <div className="space-y-6">
          <WorkspaceGeneralCard workspace={workspaceDetail} isAdmin={isAdmin} />
          <WorkspaceMembersCard
            workspace={workspaceDetail}
            currentUserId={currentUser?.id}
            isAdmin={isAdmin}
          />
          {isAdmin ? <WorkspaceDangerZoneCard workspace={workspaceDetail} /> : null}
        </div>
      ) : null}
    </div>
  );
}
