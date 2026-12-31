import type {
  SprintSummary,
  TaskAnalyticsResponse,
  WorkspaceDetail,
  WorkspaceSummary,
} from '@cadence/shared-types';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { authApi } from '../../lib/auth-api';
import { healthApi } from '../../lib/health-api';
import { queryClient } from '../../lib/query-client';
import { sprintApi } from '../../lib/sprint-api';
import { taskApi } from '../../lib/task-api';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import { useWorkspaceStore } from '../../stores/workspace.store';

describe('WorkspaceAnalyticsPage (/analytics)', () => {
  const userProfile = {
    id: 'user-1',
    email: 'alice@cadence.dev',
    name: 'Alice Johnson',
    avatarUrl: null,
    createdAt: '2026-12-16T12:00:00.000Z',
    updatedAt: '2026-12-16T12:00:00.000Z',
  };

  const wsSummary: WorkspaceSummary = {
    id: 'ws-1',
    name: 'Core Platform',
    slug: 'core-platform',
    description: null,
    createdById: 'user-1',
    role: 'admin',
    memberCount: 1,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
  };

  const wsDetail: WorkspaceDetail = {
    ...wsSummary,
    members: [],
  };

  const sprint14: SprintSummary = {
    id: '11111111-1111-4111-8111-111111111111',
    workspaceId: 'ws-1',
    name: 'Sprint 14',
    goal: 'Checkout v2',
    status: 'active',
    startDate: '2026-12-15T00:00:00.000Z',
    endDate: '2026-12-28T00:00:00.000Z',
    completedAt: null,
    totalTasks: 10,
    completedTasks: 6,
    incompleteTasks: 4,
    createdAt: '2026-12-14T00:00:00.000Z',
    updatedAt: '2026-12-14T00:00:00.000Z',
  };

  const sampleAnalytics: TaskAnalyticsResponse = {
    scope: {
      workspaceId: 'ws-1',
      sprintId: null,
      includeArchived: false,
    },
    kpis: {
      totalTasks: 24,
      completedTasks: 15,
      inProgressTasks: 4,
      overdueTasks: 2,
      completionRate: 62.5,
      totalEstimatedHours: 84,
      totalActualHours: 61.5,
      completedEstimatedHours: 52,
      completedActualHours: 48.5,
    },
    byStatus: [
      { status: 'backlog', count: 2 },
      { status: 'todo', count: 2 },
      { status: 'in_progress', count: 4 },
      { status: 'in_review', count: 1 },
      { status: 'completed', count: 15 },
      { status: 'cancelled', count: 0 },
    ],
    byPriority: [
      { priority: 'low', count: 4 },
      { priority: 'medium', count: 8 },
      { priority: 'high', count: 9 },
      { priority: 'critical', count: 3 },
    ],
    byCategory: [
      { category: 'feature', count: 11 },
      { category: 'bug', count: 6 },
      { category: 'improvement', count: 4 },
      { category: 'chore', count: 2 },
      { category: 'docs', count: 1 },
    ],
    sprintVelocity: [
      {
        sprintId: sprint14.id,
        name: 'Sprint 14',
        status: 'active',
        startDate: sprint14.startDate,
        endDate: sprint14.endDate,
        completedAt: null,
        totalTasks: 10,
        completedTasks: 6,
        estimatedHours: 40,
        actualHours: 29,
      },
    ],
    burndown: {
      sprintId: sprint14.id,
      sprintName: 'Sprint 14',
      sprintStatus: 'active',
      startDate: sprint14.startDate!,
      endDate: sprint14.endDate!,
      totalTasks: 10,
      totalEstimatedHours: 40,
      points: [
        {
          date: '2026-12-15',
          idealRemainingTasks: 10,
          actualRemainingTasks: 10,
          idealRemainingHours: 40,
          actualRemainingHours: 40,
        },
        {
          date: '2026-12-16',
          idealRemainingTasks: 5,
          actualRemainingTasks: 6,
          idealRemainingHours: 20,
          actualRemainingHours: 24,
        },
        {
          date: '2026-12-17',
          idealRemainingTasks: 0,
          actualRemainingTasks: null,
          idealRemainingHours: 0,
          actualRemainingHours: null,
        },
      ],
    },
  };

  function setupAnalyticsPage(
    url = '/analytics',
    analyticsPayload: TaskAnalyticsResponse = sampleAnalytics,
    sprints: SprintSummary[] = [sprint14],
  ) {
    window.history.pushState({}, '', url);
    vi.spyOn(authApi, 'getMe').mockResolvedValue(userProfile);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-30T12:00:00.000Z',
      uptime: 100,
      services: { api: 'up', database: 'up' },
    });
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([wsSummary]);
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue(wsDetail);
    vi.spyOn(sprintApi, 'listSprints').mockResolvedValue(sprints);
    const getAnalyticsSpy = vi.spyOn(taskApi, 'getAnalytics').mockResolvedValue(analyticsPayload);

    useAuthStore.getState().setSession({
      user: userProfile,
      tokens: {
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    });

    return { getAnalyticsSpy };
  }

  beforeEach(() => {
    localStorage.clear();
    queryClient.clear();
    useAuthStore.getState().clearSession();
    useWorkspaceStore.getState().clearWorkspace();
    useUiStore.setState({ theme: 'light', sidebarCollapsed: false });
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders KPI cards, charts, breakdowns, and metric/scope toggles', async () => {
    const user = userEvent.setup();
    const { getAnalyticsSpy } = setupAnalyticsPage('/analytics');

    render(<App />);

    const kpisSection = await screen.findByLabelText('Analytics KPIs');
    expect(within(kpisSection).getByText('24')).toBeInTheDocument();
    expect(within(kpisSection).getByText('62.5%')).toBeInTheDocument();
    expect(within(kpisSection).getByText('61.5h / 84h')).toBeInTheDocument();
    expect(within(kpisSection).getByText('Action needed')).toBeInTheDocument();

    expect(screen.getByRole('region', { name: 'Sprint Burndown' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Sprint Velocity & Delivery' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Tasks by Status' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Tasks by Priority' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Tasks by Category' })).toBeInTheDocument();

    // Toggle Sprint Velocity metric to Hours
    const velocityGroup = screen.getByRole('group', { name: 'Velocity metric' });
    await user.click(within(velocityGroup).getByRole('button', { name: 'hours' }));
    expect(screen.getByText('Actual vs. estimated hours across sprints')).toBeInTheDocument();

    // Change scope to Sprint 14 and enable Include archived -> syncs URL & re-queries
    await user.selectOptions(screen.getByLabelText('Scope analytics by sprint'), sprint14.id);
    expect(window.location.search).toContain(`sprintId=${sprint14.id}`);
    expect(getAnalyticsSpy).toHaveBeenCalledWith('ws-1', {
      sprintId: sprint14.id,
      includeArchived: false,
    });

    await user.click(screen.getByLabelText('Include archived'));
    expect(window.location.search).toContain('archived=1');
    expect(getAnalyticsSpy).toHaveBeenCalledWith('ws-1', {
      sprintId: sprint14.id,
      includeArchived: true,
    });
  });

  it('shows empty workspace state and Backlog burndown notice', async () => {
    const user = userEvent.setup();
    const emptyAnalytics: TaskAnalyticsResponse = {
      scope: { workspaceId: 'ws-1', sprintId: null, includeArchived: false },
      kpis: {
        totalTasks: 0,
        completedTasks: 0,
        inProgressTasks: 0,
        overdueTasks: 0,
        completionRate: 0,
        totalEstimatedHours: 0,
        totalActualHours: 0,
        completedEstimatedHours: 0,
        completedActualHours: 0,
      },
      byStatus: sampleAnalytics.byStatus.map((item) => ({ ...item, count: 0 })),
      byPriority: sampleAnalytics.byPriority.map((item) => ({ ...item, count: 0 })),
      byCategory: sampleAnalytics.byCategory.map((item) => ({ ...item, count: 0 })),
      sprintVelocity: [],
      burndown: null,
    };

    const { getAnalyticsSpy } = setupAnalyticsPage('/analytics', emptyAnalytics, []);
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'No analytics data yet' }),
    ).toBeInTheDocument();

    // Switch scope to Backlog -> shows Backlog burndown unavailable message
    getAnalyticsSpy.mockResolvedValueOnce({
      ...emptyAnalytics,
      scope: { workspaceId: 'ws-1', sprintId: 'backlog', includeArchived: false },
      kpis: { ...emptyAnalytics.kpis, totalTasks: 2 },
    });
    await user.selectOptions(screen.getByLabelText('Scope analytics by sprint'), 'backlog');
    expect(
      await screen.findByText('Burndown is unavailable for Backlog scope'),
    ).toBeInTheDocument();
  });

  it('shows error banner and recovers on Retry click', async () => {
    const user = userEvent.setup();
    const { getAnalyticsSpy } = setupAnalyticsPage('/analytics');
    getAnalyticsSpy.mockRejectedValue(new Error('Analytics service unavailable'));

    render(<App />);

    expect(
      await screen.findByText('Analytics service unavailable', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    getAnalyticsSpy.mockResolvedValue(sampleAnalytics);
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByLabelText('Analytics KPIs')).toBeInTheDocument();
  });
});
