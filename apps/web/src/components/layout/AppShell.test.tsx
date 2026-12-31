import type { WorkspaceDetail, WorkspaceSummary } from '@cadence/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ApiClientError } from '../../lib/api-error';
import { authApi } from '../../lib/auth-api';
import { healthApi } from '../../lib/health-api';
import { queryClient } from '../../lib/query-client';
import { sprintApi } from '../../lib/sprint-api';
import { taskApi } from '../../lib/task-api';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { HealthStatusBadge } from './HealthStatusBadge';

describe('AppShell, WorkspaceSwitcher, Health & Theme', () => {
  const userProfile = {
    id: 'user-1',
    email: 'alice@cadence.dev',
    name: 'Alice Johnson',
    avatarUrl: null,
    createdAt: '2026-12-16T12:00:00.000Z',
    updatedAt: '2026-12-16T12:00:00.000Z',
  };

  const wsCore: WorkspaceSummary = {
    id: 'ws-1',
    name: 'Core Platform',
    slug: 'core-platform',
    description: 'Engineering sprints & backlog',
    createdById: 'user-1',
    role: 'admin',
    memberCount: 3,
    createdAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
  };

  const wsMobile: WorkspaceSummary = {
    id: 'ws-2',
    name: 'Mobile Apps',
    slug: 'mobile-apps',
    description: 'iOS and Android client teams',
    createdById: 'user-2',
    role: 'member',
    memberCount: 5,
    createdAt: '2026-12-21T12:00:00.000Z',
    updatedAt: '2026-12-21T12:00:00.000Z',
  };

  function seedSession() {
    vi.spyOn(authApi, 'getMe').mockResolvedValue(userProfile);
    vi.spyOn(taskApi, 'listTasks').mockResolvedValue({
      items: [],
      meta: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
    vi.spyOn(sprintApi, 'listSprints').mockResolvedValue([]);
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue({ ...wsCore, members: [] });
    useAuthStore.getState().setSession({
      user: userProfile,
      tokens: {
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    });
  }

  beforeEach(() => {
    localStorage.clear();
    queryClient.clear();
    useAuthStore.getState().clearSession();
    useWorkspaceStore.getState().clearWorkspace();
    useUiStore.setState({ theme: 'light', sidebarCollapsed: false });
    document.documentElement.classList.remove('dark');
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows zero-workspace onboarding and creates the first workspace via modal', async () => {
    const user = userEvent.setup();
    seedSession();

    const createdDetail: WorkspaceDetail = {
      ...wsCore,
      members: [],
    };

    const listSpy = vi
      .spyOn(workspaceApi, 'listWorkspaces')
      .mockResolvedValueOnce([])
      .mockResolvedValue([wsCore]);
    const createSpy = vi.spyOn(workspaceApi, 'createWorkspace').mockResolvedValue(createdDetail);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 100,
      services: { api: 'up', database: 'up' },
    });

    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'Create your first workspace' }),
    ).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(1);

    await user.click(
      within(screen.getByRole('main')).getByRole('button', { name: 'Create workspace' }),
    );

    const dialog = screen.getByRole('dialog', { name: 'Create workspace' });
    await user.type(within(dialog).getByLabelText('Workspace name'), 'Core Platform');
    await user.type(within(dialog).getByLabelText('Slug (optional)'), 'core-platform');
    await user.click(within(dialog).getByRole('button', { name: 'Create workspace' }));

    expect(createSpy).toHaveBeenCalledWith({
      name: 'Core Platform',
      slug: 'core-platform',
      description: null,
    });
    expect(await screen.findByRole('heading', { name: 'Tasks & Board' })).toBeInTheDocument();
    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe('ws-1');
  });

  it('maps 409 uniqueSlug server errors onto the slug field in CreateWorkspaceModal', async () => {
    const user = userEvent.setup();
    seedSession();

    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([wsCore]);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 100,
      services: { api: 'up', database: 'up' },
    });
    vi.spyOn(workspaceApi, 'createWorkspace').mockRejectedValue(
      new ApiClientError({
        statusCode: 409,
        error: 'Conflict',
        message: 'Workspace slug is already taken',
        details: [
          {
            field: 'slug',
            code: 'uniqueSlug',
            message: 'Workspace slug is already taken',
          },
        ],
      }),
    );

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Tasks & Board' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Switch workspace (Core Platform)' }));
    await user.click(screen.getByRole('button', { name: 'Create workspace' }));

    const dialog = screen.getByRole('dialog', { name: 'Create workspace' });
    await user.type(within(dialog).getByLabelText('Workspace name'), 'Core Platform');
    await user.type(within(dialog).getByLabelText('Slug (optional)'), 'core-platform');
    await user.click(within(dialog).getByRole('button', { name: 'Create workspace' }));

    expect(await within(dialog).findByText('Workspace slug is already taken')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Slug (optional)')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('switches active workspace in WorkspaceSwitcher and updates store + overview', async () => {
    const user = userEvent.setup();
    seedSession();

    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([wsCore, wsMobile]);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 100,
      services: { api: 'up', database: 'up' },
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Tasks & Board' })).toBeInTheDocument();
    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe('ws-1');

    await user.click(screen.getByRole('button', { name: 'Switch workspace (Core Platform)' }));
    await user.click(screen.getByRole('option', { name: /Mobile Apps/i }));

    expect(useWorkspaceStore.getState().activeWorkspaceId).toBe('ws-2');
    expect(await screen.findByText(/Mobile Apps · 0 tasks/i)).toBeInTheDocument();
  });

  it('toggles sidebar collapse, mobile navigation drawer, and dark theme', async () => {
    const user = userEvent.setup();
    seedSession();

    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([wsCore]);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 100,
      services: { api: 'up', database: 'up' },
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Tasks & Board' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(useUiStore.getState().sidebarCollapsed).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(screen.getByRole('complementary', { name: 'Mobile navigation' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close navigation menu' }));
    expect(
      screen.queryByRole('complementary', { name: 'Mobile navigation' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(useUiStore.getState().theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('renders HealthStatusBadge states (online, degraded, offline) and supports manual refresh', async () => {
    const user = userEvent.setup();
    const isolatedClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    const healthSpy = vi
      .spyOn(healthApi, 'getHealth')
      .mockResolvedValueOnce({
        status: 'ok',
        timestamp: '2026-12-28T12:00:00.000Z',
        uptime: 100,
        version: '0.1.0',
        services: { api: 'up', database: 'up' },
      })
      .mockResolvedValueOnce({
        status: 'degraded',
        timestamp: '2026-12-28T12:00:30.000Z',
        uptime: 130,
        version: '0.1.0',
        services: { api: 'up', database: 'down' },
      })
      .mockResolvedValueOnce({
        status: 'error',
        timestamp: '2026-12-28T12:01:00.000Z',
        uptime: 160,
        version: '0.1.0',
        services: { api: 'down', database: 'down' },
      });

    render(
      <QueryClientProvider client={isolatedClient}>
        <HealthStatusBadge />
      </QueryClientProvider>,
    );

    const onlineButton = await screen.findByRole('button', {
      name: 'System health: API & DB Online',
    });
    await user.click(onlineButton);

    const dialog = screen.getByRole('dialog', { name: 'System health details' });
    expect(within(dialog).getByText('0.1.0')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Refresh health status' }));
    expect(
      await screen.findByRole('button', { name: 'System health: DB Degraded' }),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Refresh health status' }));
    expect(
      await screen.findByRole('button', { name: 'System health: API Offline' }),
    ).toBeInTheDocument();
    expect(healthSpy).toHaveBeenCalledTimes(3);
  });

  it('opens and closes the mobile navigation drawer via trigger and Escape key', async () => {
    const user = userEvent.setup();
    seedSession();
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 100,
      services: { api: 'up', database: 'up' },
    });
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([wsCore]);

    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Open navigation menu' }));
    expect(screen.getByRole('complementary', { name: 'Mobile navigation' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('complementary', { name: 'Mobile navigation' }),
    ).not.toBeInTheDocument();
  });
});
