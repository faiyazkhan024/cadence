import type {
  SprintSummary,
  TaskDetail,
  TaskSummary,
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

describe('WorkspaceTasksPage (Data Table, Multi-Filter, Search & URL Sync)', () => {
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
    members: [
      {
        id: 'mem-1',
        workspaceId: 'ws-1',
        userId: 'user-1',
        role: 'admin',
        user: {
          id: userProfile.id,
          email: userProfile.email,
          name: userProfile.name,
          avatarUrl: userProfile.avatarUrl,
        },
        createdAt: '2026-12-20T00:00:00.000Z',
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
    ],
  };

  const activeSprint: SprintSummary = {
    id: '11111111-1111-4111-8111-111111111111',
    workspaceId: 'ws-1',
    name: 'Sprint 14',
    goal: null,
    status: 'active',
    startDate: '2026-12-01T00:00:00.000Z',
    endDate: '2026-12-14T00:00:00.000Z',
    completedAt: null,
    totalTasks: 2,
    completedTasks: 0,
    incompleteTasks: 2,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const task1: TaskSummary = {
    id: 'task-1',
    workspaceId: 'ws-1',
    sprintId: activeSprint.id,
    assigneeId: 'user-1',
    reporterId: 'user-1',
    title: 'Implement OAuth2 PKCE flow',
    description: 'Auth refactor',
    status: 'in_progress',
    priority: 'critical',
    category: 'feature',
    tags: ['auth', 'security'],
    estimatedHours: 12,
    actualHours: 7.5,
    dueDate: '2026-12-31T00:00:00.000Z',
    completedAt: null,
    position: 0,
    isArchived: false,
    deletedAt: null,
    createdAt: '2026-12-29T10:00:00.000Z',
    updatedAt: '2026-12-29T10:00:00.000Z',
    assignee: wsDetail.members[0].user,
    reporter: wsDetail.members[0].user,
    sprint: { id: activeSprint.id, name: 'Sprint 14', status: 'active' },
    subtaskCount: 2,
    completedSubtaskCount: 1,
    commentCount: 3,
  };

  const task2: TaskSummary = {
    id: 'task-2',
    workspaceId: 'ws-1',
    sprintId: null,
    assigneeId: null,
    reporterId: 'user-1',
    title: 'Fix kanban flicker',
    description: 'UI bug',
    status: 'todo',
    priority: 'high',
    category: 'bug',
    tags: ['frontend'],
    estimatedHours: 4,
    actualHours: null,
    dueDate: null,
    completedAt: null,
    position: 1,
    isArchived: false,
    deletedAt: null,
    createdAt: '2026-12-28T10:00:00.000Z',
    updatedAt: '2026-12-28T10:00:00.000Z',
    assignee: null,
    reporter: wsDetail.members[0].user,
    sprint: null,
    subtaskCount: 0,
    completedSubtaskCount: 0,
    commentCount: 0,
  };

  function setupPage(url = '/', initialItems = [task1, task2]) {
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
    vi.spyOn(sprintApi, 'listSprints').mockResolvedValue([activeSprint]);

    const listTasksSpy = vi.spyOn(taskApi, 'listTasks').mockResolvedValue({
      items: initialItems,
      meta: {
        page: 1,
        limit: 20,
        total: initialItems.length,
        totalPages: initialItems.length > 0 ? 1 : 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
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

    return { listTasksSpy };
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

  it('hydrates initial URL query filters and updates URL params on filter, search, and sort changes', async () => {
    const user = userEvent.setup();
    const { listTasksSpy } = setupPage(
      '/?status=todo,in_progress&priority=high&q=oauth&archived=1&sortBy=dueDate&sortOrder=asc&page=2',
      [task1],
    );

    render(<App />);

    expect(await screen.findByText('Implement OAuth2 PKCE flow')).toBeInTheDocument();
    expect(listTasksSpy).toHaveBeenCalledWith('ws-1', {
      page: 2,
      limit: 20,
      search: 'oauth',
      status: ['todo', 'in_progress'],
      priority: ['high'],
      category: undefined,
      sprintId: undefined,
      assigneeId: undefined,
      tag: undefined,
      includeArchived: true,
      sortBy: 'dueDate',
      sortOrder: 'asc',
    });

    expect(screen.getByLabelText('Search tasks')).toHaveValue('oauth');

    // Toggle column sort on Title -> sets sortBy=title, sortOrder=asc and resets page=1
    await user.click(screen.getByRole('button', { name: 'Title' }));
    expect(window.location.search).toContain('sortBy=title');
    expect(window.location.search).toContain('sortOrder=asc');
    expect(window.location.search).not.toContain('page=2');

    // Clear all filters
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(window.location.search).not.toContain('q=');
    expect(window.location.search).not.toContain('status=');
    expect(window.location.search).not.toContain('archived=1');
  });

  it('supports inline status/priority updates, archive toggle, multi-filter popover, and opening drawer/modal', async () => {
    const user = userEvent.setup();
    const { listTasksSpy } = setupPage('/', [task1, task2]);

    const updateSpy = vi.spyOn(taskApi, 'updateTask').mockResolvedValue({
      ...task1,
      status: 'completed',
    });
    const archiveSpy = vi.spyOn(taskApi, 'archiveTask').mockResolvedValue({
      task: { ...task2, isArchived: true },
    });

    const detailPayload: TaskDetail = {
      ...task1,
      subtasks: [],
      comments: [],
      activities: [],
    };
    vi.spyOn(taskApi, 'getTask').mockResolvedValue(detailPayload);

    render(<App />);

    expect(await screen.findByText('Implement OAuth2 PKCE flow')).toBeInTheDocument();

    // Multi-filter Status popover -> select Todo
    await user.click(screen.getByRole('button', { name: /Status \(All\)/i }));
    const statusMenu = screen.getByRole('menu', { name: 'Status options' });
    await user.click(within(statusMenu).getByLabelText('Todo'));
    expect(window.location.search).toContain('status=todo');
    expect(listTasksSpy).toHaveBeenCalledWith(
      'ws-1',
      expect.objectContaining({ status: ['todo'], page: 1 }),
    );

    // Inline row status change
    await user.selectOptions(
      screen.getByLabelText('Status for Implement OAuth2 PKCE flow'),
      'completed',
    );
    expect(updateSpy).toHaveBeenCalledWith('ws-1', 'task-1', { status: 'completed' });

    // Archive button on row 2
    await user.click(screen.getByRole('button', { name: 'Archive Fix kanban flicker' }));
    expect(archiveSpy).toHaveBeenCalledWith('ws-1', 'task-2');
    expect(await screen.findByText('Archived Fix kanban flicker')).toBeInTheDocument();

    // Click task title -> opens TaskDetailDrawer
    await user.click(screen.getByRole('button', { name: 'Implement OAuth2 PKCE flow' }));
    expect(
      await screen.findByRole('dialog', { name: 'Implement OAuth2 PKCE flow' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close task detail drawer' }));

    // Click New task -> opens TaskFormModal
    await user.click(screen.getByRole('button', { name: 'New task' }));
    expect(screen.getByRole('dialog', { name: 'Create task' })).toBeInTheDocument();
  });

  it('supports debounced search and filtered empty state recovery', async () => {
    const user = userEvent.setup();
    const { listTasksSpy } = setupPage('/', [task1]);

    render(<App />);

    expect(await screen.findByText('Implement OAuth2 PKCE flow')).toBeInTheDocument();

    listTasksSpy.mockResolvedValue({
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

    await user.type(screen.getByLabelText('Search tasks'), 'nonexistent{Enter}');
    expect(
      await screen.findByRole('heading', { name: 'No tasks match your filters' }),
    ).toBeInTheDocument();
    expect(window.location.search).toContain('q=nonexistent');
  });

  it('renders the 6-column Kanban board, supports quick-move, rollback on error, column collapse, and quick-add', async () => {
    const user = userEvent.setup();
    const { listTasksSpy } = setupPage('/?view=board', [task1, task2]);

    const moveSpy = vi.spyOn(taskApi, 'moveTask').mockResolvedValue({
      task: { ...task2, status: 'in_review', position: 0 },
      columnTasks: [{ id: task2.id, status: 'in_review', position: 0 }],
    });

    const detailPayload: TaskDetail = {
      ...task1,
      subtasks: [],
      comments: [],
      activities: [],
    };
    vi.spyOn(taskApi, 'getTask').mockResolvedValue(detailPayload);

    render(<App />);

    expect(await screen.findByLabelText('Kanban board')).toBeInTheDocument();
    expect(listTasksSpy).toHaveBeenCalledWith(
      'ws-1',
      expect.objectContaining({
        page: 1,
        limit: 100,
        status: undefined,
        sortBy: 'position',
        sortOrder: 'asc',
      }),
    );

    // Status popover is hidden in board mode
    expect(screen.queryByRole('button', { name: /Status \(All\)/i })).not.toBeInTheDocument();

    // All 6 columns render with expected counts
    expect(screen.getByTestId('kanban-column-backlog')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-todo')).toHaveTextContent('Fix kanban flicker');
    expect(screen.getByTestId('kanban-column-in_progress')).toHaveTextContent(
      'Implement OAuth2 PKCE flow',
    );
    expect(screen.getByTestId('kanban-column-in_review')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-completed')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-cancelled')).toBeInTheDocument();

    // Quick-move card from To Do -> In Review
    await user.selectOptions(
      screen.getByLabelText('Move Fix kanban flicker to column'),
      'in_review',
    );
    expect(moveSpy).toHaveBeenCalledWith('ws-1', 'task-2', {
      status: 'in_review',
      position: 0,
    });
    expect(await screen.findByText('Moved "Fix kanban flicker" to In Review')).toBeInTheDocument();

    // Error rollback on failed move
    moveSpy.mockRejectedValueOnce(new Error('Network timeout moving card'));
    await user.selectOptions(
      screen.getByLabelText('Move Implement OAuth2 PKCE flow to column'),
      'completed',
    );
    expect(await screen.findByText('Network timeout moving card')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-in_progress')).toHaveTextContent(
      'Implement OAuth2 PKCE flow',
    );

    // Collapse & expand Cancelled column
    await user.click(screen.getByRole('button', { name: 'Collapse Cancelled column' }));
    expect(screen.getByRole('button', { name: 'Expand Cancelled column' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Expand Cancelled column' }));

    // Filter by active sprint and click column "+" quick-add -> preselects In Review + active sprint
    await user.selectOptions(screen.getByLabelText('Filter by sprint'), activeSprint.id);
    await user.click(screen.getByRole('button', { name: 'Add task to In Review' }));
    const dialog = screen.getByRole('dialog', { name: 'Create task' });
    expect(within(dialog).getByLabelText(/^Status/i)).toHaveValue('in_review');
    expect(within(dialog).getByLabelText(/^Sprint/i)).toHaveValue(activeSprint.id);
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    // Clicking card title opens TaskDetailDrawer
    await user.click(screen.getByRole('button', { name: 'Implement OAuth2 PKCE flow' }));
    expect(
      await screen.findByRole('dialog', { name: 'Implement OAuth2 PKCE flow' }),
    ).toBeInTheDocument();
  });
});
