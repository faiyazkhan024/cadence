import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { authApi } from './lib/auth-api';
import { healthApi } from './lib/health-api';
import { queryClient } from './lib/query-client';
import { sprintApi } from './lib/sprint-api';
import { taskApi } from './lib/task-api';
import { workspaceApi } from './lib/workspace-api';
import { useAuthStore } from './stores/auth.store';
import { useUiStore } from './stores/ui.store';
import { useWorkspaceStore } from './stores/workspace.store';

describe('App bootstrap & routing', () => {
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

  it('redirects unauthenticated visitors to the Cadence Sign in page', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Sign in to Cadence' })).toBeInTheDocument();
    expect(screen.getByText('Cadence')).toBeInTheDocument();
  });

  it('renders authenticated app shell and active workspace overview when a valid session exists', async () => {
    const userProfile = {
      id: 'user-1',
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      avatarUrl: null,
      createdAt: '2026-12-16T12:00:00.000Z',
      updatedAt: '2026-12-16T12:00:00.000Z',
    };

    vi.spyOn(authApi, 'getMe').mockResolvedValue(userProfile);
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([
      {
        id: 'ws-1',
        name: 'Core Platform',
        slug: 'core-platform',
        description: 'Platform engineering workspace',
        createdById: 'user-1',
        role: 'admin',
        memberCount: 3,
        createdAt: '2026-12-20T12:00:00.000Z',
        updatedAt: '2026-12-20T12:00:00.000Z',
      },
    ]);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 120,
      version: '0.1.0',
      services: { api: 'up', database: 'up' },
    });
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
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue({
      id: 'ws-1',
      name: 'Core Platform',
      slug: 'core-platform',
      description: 'Platform engineering workspace',
      createdById: 'user-1',
      role: 'admin',
      memberCount: 3,
      createdAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
      members: [],
    });

    useAuthStore.getState().setSession({
      user: userProfile,
      tokens: {
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Tasks & Board' })).toBeInTheDocument();
    expect(screen.getByText(/Core Platform · 0 tasks/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tasks & Board' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sprints' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Analytics' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Workspace Settings' })).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'System health: API & DB Online' }),
    ).toBeInTheDocument();
  });

  it('toggles theme state in Zustand UI store and updates document root class', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(useUiStore.getState().theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
