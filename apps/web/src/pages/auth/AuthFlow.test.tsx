import { render, screen } from '@testing-library/react';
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

describe('Auth UI Flows (Login, Register, Protected Routes & Profile)', () => {
  const sampleSession = {
    user: {
      id: 'user-1',
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      avatarUrl: null,
      createdAt: '2026-12-16T12:00:00.000Z',
      updatedAt: '2026-12-16T12:00:00.000Z',
    },
    tokens: {
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      tokenType: 'Bearer' as const,
      expiresIn: 900,
    },
  };

  const sampleWorkspace = {
    id: 'ws-1',
    name: 'Core Platform',
    slug: 'core-platform',
    description: 'Platform engineering',
    createdById: 'user-1',
    role: 'admin' as const,
    memberCount: 1,
    createdAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
  };

  beforeEach(() => {
    localStorage.clear();
    queryClient.clear();
    useAuthStore.getState().clearSession();
    useWorkspaceStore.getState().clearWorkspace();
    useUiStore.setState({ theme: 'light', sidebarCollapsed: false });
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated /settings/profile to /login, signs in back to /settings/profile, and signs out', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/settings/profile');

    vi.spyOn(authApi, 'login').mockImplementation(async () => {
      useAuthStore.getState().setSession(sampleSession);
      return sampleSession;
    });
    vi.spyOn(authApi, 'getMe').mockResolvedValue(sampleSession.user);
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([sampleWorkspace]);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 45,
      services: { api: 'up', database: 'up' },
    });
    vi.spyOn(authApi, 'logout').mockImplementation(async () => {
      useAuthStore.getState().clearSession();
      return { loggedOut: true };
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Sign in to Cadence' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Email'), 'alice@cadence.dev');
    await user.type(screen.getByLabelText('Password'), 'Password123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Profile Settings' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in to Cadence' })).toBeInTheDocument();
  });

  it('allows navigating from /login to /register and registering into the protected workspace', async () => {
    const user = userEvent.setup();
    window.history.pushState({}, '', '/login');

    vi.spyOn(authApi, 'register').mockImplementation(async () => {
      useAuthStore.getState().setSession(sampleSession);
      return sampleSession;
    });
    vi.spyOn(authApi, 'getMe').mockResolvedValue(sampleSession.user);
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([sampleWorkspace]);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 45,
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
      ...sampleWorkspace,
      members: [],
    });

    render(<App />);

    await user.click(screen.getByRole('link', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Full name'), 'Alice Johnson');
    await user.type(screen.getByLabelText('Work email'), 'alice@cadence.dev');
    await user.type(screen.getByLabelText('Password'), 'Password123');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Tasks & Board' })).toBeInTheDocument();
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
  });
});
