import { TASK_FILTER_TOKENS } from '@cadence/shared-types';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { AuthErrorBanner } from '../../components/auth/AuthErrorBanner';
import {
  BreakdownChartsGrid,
  KpiSummaryGrid,
  SprintBurndownCard,
  SprintVelocityCard,
} from '../../components/analytics/AnalyticsCharts';
import { useAppShellContext } from '../../components/layout/app-shell.context';
import { sprintApi } from '../../lib/sprint-api';
import { taskApi } from '../../lib/task-api';

export function WorkspaceAnalyticsPage() {
  const { activeWorkspace } = useAppShellContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const workspaceId = activeWorkspace?.id;
  const sprintIdParam = searchParams.get('sprintId') ?? '';
  const includeArchived =
    searchParams.get('archived') === '1' || searchParams.get('archived') === 'true';

  const sprintsQuery = useQuery({
    queryKey: ['workspaces', workspaceId, 'sprints'],
    queryFn: () => sprintApi.listSprints(workspaceId!),
    enabled: Boolean(workspaceId),
  });

  const analyticsQuery = useQuery({
    queryKey: [
      'workspaces',
      workspaceId,
      'analytics',
      { sprintId: sprintIdParam, includeArchived },
    ],
    queryFn: () =>
      taskApi.getAnalytics(workspaceId!, {
        sprintId: sprintIdParam || undefined,
        includeArchived,
      }),
    enabled: Boolean(workspaceId),
    placeholderData: keepPreviousData,
  });

  if (!activeWorkspace || !workspaceId) {
    return null;
  }

  const updateParams = (nextSprintId: string, nextArchived: boolean) => {
    const next = new URLSearchParams();
    if (nextSprintId) next.set('sprintId', nextSprintId);
    if (nextArchived) next.set('archived', '1');
    setSearchParams(next, { replace: true });
  };

  const sprints = sprintsQuery.data ?? [];
  const analytics = analyticsQuery.data;
  const isEmptyWorkspace =
    analytics &&
    analytics.kpis.totalTasks === 0 &&
    analytics.sprintVelocity.length === 0 &&
    !sprintIdParam &&
    !includeArchived;

  return (
    <div className="mx-auto max-w-6xl space-y-5 py-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {activeWorkspace.name} · Real-time sprint velocity, burndown, and delivery metrics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Scope analytics by sprint"
            value={sprintIdParam}
            onChange={(event) => updateParams(event.target.value, includeArchived)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">All Sprints (Workspace)</option>
            <option value={TASK_FILTER_TOKENS.BACKLOG_SPRINT}>Backlog (No sprint)</option>
            {sprints.map((sprint) => (
              <option key={sprint.id} value={sprint.id}>
                {sprint.name}
              </option>
            ))}
          </select>

          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(event) => updateParams(sprintIdParam, event.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700"
            />
            <span>Include archived</span>
          </label>
        </div>
      </div>

      {analyticsQuery.isPending && !analytics ? (
        <div aria-label="Loading analytics" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
            <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
          </div>
        </div>
      ) : analyticsQuery.isError && !analytics ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <AuthErrorBanner
            message={
              analyticsQuery.error instanceof Error
                ? analyticsQuery.error.message
                : 'Unable to load workspace analytics.'
            }
          />
          <button
            type="button"
            onClick={() => void analyticsQuery.refetch()}
            className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Retry
          </button>
        </div>
      ) : isEmptyWorkspace ? (
        <section className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No analytics data yet
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create tasks and sprints in {activeWorkspace.name} to track burndown, velocity, and
            status breakdowns.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create your first task</span>
          </Link>
        </section>
      ) : analytics ? (
        <div className="space-y-4">
          <KpiSummaryGrid kpis={analytics.kpis} />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SprintBurndownCard
              burndown={analytics.burndown}
              scopedSprintId={analytics.scope.sprintId}
            />
            <SprintVelocityCard sprintVelocity={analytics.sprintVelocity} />
          </div>

          <BreakdownChartsGrid analytics={analytics} />
        </div>
      ) : null}
    </div>
  );
}
