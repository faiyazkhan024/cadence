import type { SprintSummary, WorkspaceSummary } from '@cadence/shared-types';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ApiClientError } from '../../lib/api-error';
import { authApi } from '../../lib/auth-api';
import { healthApi } from '../../lib/health-api';
import { queryClient } from '../../lib/query-client';
import { sprintApi } from '../../lib/sprint-api';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import { useWorkspaceStore } from '../../stores/workspace.store';

describe('SprintsPage (/sprints)', () => {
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
    description: 'Platform engineering',
    createdById: 'user-1',
    role: 'admin',
    memberCount: 3,
    createdAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
  };

  const activeSprint: SprintSummary = {
    id: 'sp-14',
    workspaceId: 'ws-1',
    name: 'Sprint 14 — Checkout v2',
    goal: 'Payment gateway migration',
    status: 'active',
    startDate: '2026-12-01T00:00:00.000Z',
    endDate: '2026-12-14T00:00:00.000Z',
    completedAt: null,
    totalTasks: 12,
    completedTasks: 9,
    incompleteTasks: 3,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
  };

  const plannedSprint: SprintSummary = {
    id: 'sp-15',
    workspaceId: 'ws-1',
    name: 'Sprint 15 — Analytics',
    goal: 'Velocity and burndown metrics',
    status: 'planned',
    startDate: '2026-12-15T00:00:00.000Z',
    endDate: '2026-12-28T00:00:00.000Z',
    completedAt: null,
    totalTasks: 0,
    completedTasks: 0,
    incompleteTasks: 0,
    createdAt: '2026-12-02T08:00:00.000Z',
    updatedAt: '2026-12-02T08:00:00.000Z',
  };

  const completedSprint: SprintSummary = {
    id: 'sp-13',
    workspaceId: 'ws-1',
    name: 'Sprint 13 — Auth & Workspaces',
    goal: 'User onboarding & workspace roles',
    status: 'completed',
    startDate: '2026-11-17T00:00:00.000Z',
    endDate: '2026-11-30T00:00:00.000Z',
    completedAt: '2026-11-30T18:00:00.000Z',
    totalTasks: 14,
    completedTasks: 14,
    incompleteTasks: 0,
    createdAt: '2026-11-17T08:00:00.000Z',
    updatedAt: '2026-11-30T18:00:00.000Z',
  };

  function setupSprintsRoute(initialSprints: SprintSummary[]) {
    window.history.pushState({}, '', '/sprints');
    vi.spyOn(authApi, 'getMe').mockResolvedValue(userProfile);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-30T09:00:00.000Z',
      uptime: 100,
      services: { api: 'up', database: 'up' },
    });
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([wsCore]);
    const listSprintsSpy = vi.spyOn(sprintApi, 'listSprints').mockResolvedValue(initialSprints);

    useAuthStore.getState().setSession({
      user: userProfile,
      tokens: {
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    });

    return { listSprintsSpy };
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

  it('shows empty state, validates date range, and creates a planned sprint', async () => {
    const user = userEvent.setup();
    const { listSprintsSpy } = setupSprintsRoute([]);

    const createSpy = vi.spyOn(sprintApi, 'createSprint').mockImplementation(async () => {
      listSprintsSpy.mockResolvedValue([plannedSprint]);
      return plannedSprint;
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'No sprints yet' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create first sprint' }));

    const dialog = screen.getByRole('dialog', { name: 'Create sprint' });
    await user.type(within(dialog).getByLabelText('Sprint name'), 'Sprint 15 — Analytics');
    await user.type(
      within(dialog).getByLabelText('Goal (optional)'),
      'Velocity and burndown metrics',
    );
    await user.type(within(dialog).getByLabelText('Start date (optional)'), '2026-12-28');
    await user.type(within(dialog).getByLabelText('End date (optional)'), '2026-12-15');
    await user.click(within(dialog).getByRole('button', { name: 'Create sprint' }));

    expect(
      await within(dialog).findByText('End date must be on or after the start date'),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    await user.clear(within(dialog).getByLabelText('Start date (optional)'));
    await user.type(within(dialog).getByLabelText('Start date (optional)'), '2026-12-15');
    await user.clear(within(dialog).getByLabelText('End date (optional)'));
    await user.type(within(dialog).getByLabelText('End date (optional)'), '2026-12-28');
    await user.click(within(dialog).getByRole('button', { name: 'Create sprint' }));

    expect(createSpy).toHaveBeenCalledWith('ws-1', {
      name: 'Sprint 15 — Analytics',
      goal: 'Velocity and burndown metrics',
      startDate: '2026-12-15T00:00:00.000Z',
      endDate: '2026-12-28T00:00:00.000Z',
    });
    expect(await screen.findByText('Sprint 15 — Analytics')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Planned (1)' })).toBeInTheDocument();
  });

  it('edits a planned sprint, activates it, and surfaces 409 conflict errors cleanly', async () => {
    const user = userEvent.setup();
    const { listSprintsSpy } = setupSprintsRoute([plannedSprint]);

    const updatedPlanned: SprintSummary = {
      ...plannedSprint,
      name: 'Sprint 15 — Analytics Pro',
    };

    const updateSpy = vi.spyOn(sprintApi, 'updateSprint').mockImplementation(async () => {
      listSprintsSpy.mockResolvedValue([updatedPlanned]);
      return updatedPlanned;
    });

    const activateSpy = vi
      .spyOn(sprintApi, 'activateSprint')
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 409,
          error: 'Conflict',
          message: 'Another sprint is already active in this workspace.',
        }),
      )
      .mockImplementationOnce(async () => {
        const activated = { ...updatedPlanned, status: 'active' as const };
        listSprintsSpy.mockResolvedValue([activated]);
        return activated;
      });

    render(<App />);

    expect(await screen.findByText('Sprint 15 — Analytics')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit Sprint 15 — Analytics' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit sprint' });
    const nameInput = within(dialog).getByLabelText('Sprint name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Sprint 15 — Analytics Pro');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(updateSpy).toHaveBeenCalledWith('ws-1', 'sp-15', {
      name: 'Sprint 15 — Analytics Pro',
      goal: 'Velocity and burndown metrics',
      startDate: '2026-12-15T00:00:00.000Z',
      endDate: '2026-12-28T00:00:00.000Z',
    });
    expect(await screen.findByText('Sprint 15 — Analytics Pro')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Start sprint' }));
    expect(
      await screen.findByText('Another sprint is already active in this workspace.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Start sprint' }));
    expect(activateSpy).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole('button', { name: 'Complete sprint' })).toBeInTheDocument();
  });

  it('completes active sprint with rollover to planned sprint, or falls back to Backlog when none planned', async () => {
    const user = userEvent.setup();
    const { listSprintsSpy } = setupSprintsRoute([activeSprint, plannedSprint, completedSprint]);

    const completedActive: SprintSummary = {
      ...activeSprint,
      status: 'completed',
      completedAt: '2026-12-30T09:00:00.000Z',
    };

    const completeSpy = vi.spyOn(sprintApi, 'completeSprint').mockImplementationOnce(async () => {
      listSprintsSpy.mockResolvedValue([plannedSprint, completedActive, completedSprint]);
      return {
        sprint: completedActive,
        rolledOverTaskCount: 3,
        targetSprintId: plannedSprint.id,
      };
    });

    render(<App />);

    expect(await screen.findByText('9 of 12 tasks completed · 3 remaining')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start sprint' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Complete sprint' }));

    const modal = screen.getByRole('dialog', { name: 'Complete Sprint 14 — Checkout v2' });
    expect(within(modal).getByText('Completed tasks')).toBeInTheDocument();
    expect(within(modal).getByText('Incomplete tasks')).toBeInTheDocument();
    expect(within(modal).getByLabelText('Target planned sprint')).toHaveValue('sp-15');

    await user.click(within(modal).getByRole('button', { name: 'Complete sprint' }));

    expect(completeSpy).toHaveBeenCalledWith('ws-1', 'sp-14', {
      targetSprintId: 'sp-15',
    });
    expect(
      await screen.findByText('Completed Sprint 14 — Checkout v2 (3 rolled over)'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Completed (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start sprint' })).toBeEnabled();
  });

  it('defaults CompleteSprintModal to Workspace Backlog when no planned sprints exist and confirms deletes', async () => {
    const user = userEvent.setup();
    const { listSprintsSpy } = setupSprintsRoute([activeSprint, completedSprint]);

    const completedActive: SprintSummary = {
      ...activeSprint,
      status: 'completed',
      completedAt: '2026-12-30T09:00:00.000Z',
    };

    const completeSpy = vi.spyOn(sprintApi, 'completeSprint').mockImplementationOnce(async () => {
      listSprintsSpy.mockResolvedValue([completedActive, completedSprint]);
      return {
        sprint: completedActive,
        rolledOverTaskCount: 3,
        targetSprintId: null,
      };
    });

    const deleteSpy = vi.spyOn(sprintApi, 'deleteSprint').mockImplementationOnce(async () => {
      listSprintsSpy.mockResolvedValue([completedActive]);
      return { deleted: true };
    });

    render(<App />);

    expect(await screen.findByText('Sprint 14 — Checkout v2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Complete sprint' }));
    const modal = screen.getByRole('dialog', { name: 'Complete Sprint 14 — Checkout v2' });
    expect(within(modal).getByText('No planned sprints available.')).toBeInTheDocument();
    await user.click(within(modal).getByRole('button', { name: 'Complete sprint' }));

    expect(completeSpy).toHaveBeenCalledWith('ws-1', 'sp-14', { targetSprintId: null });
    expect(await screen.findByRole('heading', { name: 'Completed (2)' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete Sprint 13 — Auth & Workspaces' }));
    expect(deleteSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(deleteSpy).toHaveBeenCalledWith('ws-1', 'sp-13');
    expect(await screen.findByRole('heading', { name: 'Completed (1)' })).toBeInTheDocument();
  });
});
