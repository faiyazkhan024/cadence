import type {
  WorkspaceDetail,
  WorkspaceMemberProfile,
  WorkspaceSummary,
} from '@cadence/shared-types';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ApiClientError } from '../../lib/api-error';
import { authApi } from '../../lib/auth-api';
import { healthApi } from '../../lib/health-api';
import { queryClient } from '../../lib/query-client';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import { useWorkspaceStore } from '../../stores/workspace.store';

describe('WorkspaceSettingsPage (/settings/workspace)', () => {
  const adminUser = {
    id: 'user-1',
    email: 'alice@cadence.dev',
    name: 'Alice Johnson',
    avatarUrl: null,
    createdAt: '2026-12-16T12:00:00.000Z',
    updatedAt: '2026-12-16T12:00:00.000Z',
  };

  const bobUser = {
    id: 'user-2',
    email: 'bob@cadence.dev',
    name: 'Bob Martinez',
    avatarUrl: null,
  };

  const chloeUser = {
    id: 'user-3',
    email: 'chloe@cadence.dev',
    name: 'Chloe Lin',
    avatarUrl: null,
  };

  const memberAlice: WorkspaceMemberProfile = {
    id: 'mem-1',
    workspaceId: 'ws-1',
    userId: 'user-1',
    role: 'admin',
    user: {
      id: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      avatarUrl: adminUser.avatarUrl,
    },
    createdAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
  };

  const memberBob: WorkspaceMemberProfile = {
    id: 'mem-2',
    workspaceId: 'ws-1',
    userId: 'user-2',
    role: 'member',
    user: bobUser,
    createdAt: '2026-12-21T12:00:00.000Z',
    updatedAt: '2026-12-21T12:00:00.000Z',
  };

  const wsSummaryAdmin: WorkspaceSummary = {
    id: 'ws-1',
    name: 'Core Platform',
    slug: 'core-platform',
    description: 'Engineering sprints & backlog',
    createdById: 'user-1',
    role: 'admin',
    memberCount: 2,
    createdAt: '2026-12-20T12:00:00.000Z',
    updatedAt: '2026-12-20T12:00:00.000Z',
  };

  const wsDetailAdmin: WorkspaceDetail = {
    ...wsSummaryAdmin,
    members: [memberAlice, memberBob],
  };

  function setupAuthenticatedSettings(summary = wsSummaryAdmin, detail = wsDetailAdmin) {
    window.history.pushState({}, '', '/settings/workspace');
    vi.spyOn(authApi, 'getMe').mockResolvedValue(adminUser);
    vi.spyOn(healthApi, 'getHealth').mockResolvedValue({
      status: 'ok',
      timestamp: '2026-12-28T12:00:00.000Z',
      uptime: 100,
      services: { api: 'up', database: 'up' },
    });
    vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([summary]);
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue(detail);

    useAuthStore.getState().setSession({
      user: adminUser,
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('updates workspace general details and maps 409 uniqueSlug errors inline', async () => {
    const user = userEvent.setup();
    setupAuthenticatedSettings();

    const updatedDetail: WorkspaceDetail = {
      ...wsDetailAdmin,
      name: 'Core Platform v2',
      slug: 'core-platform-v2',
      description: 'Updated engineering scope',
    };

    const updateSpy = vi
      .spyOn(workspaceApi, 'updateWorkspace')
      .mockRejectedValueOnce(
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
      )
      .mockResolvedValueOnce(updatedDetail);

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Workspace Settings' })).toBeInTheDocument();

    const nameInput = await screen.findByLabelText('Workspace name');
    const slugInput = screen.getByLabelText('Slug');
    const descInput = screen.getByLabelText('Description');

    await user.clear(slugInput);
    await user.type(slugInput, 'taken-slug');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Workspace slug is already taken')).toBeInTheDocument();
    expect(slugInput).toHaveAttribute('aria-invalid', 'true');

    await user.clear(nameInput);
    await user.type(nameInput, 'Core Platform v2');
    await user.clear(slugInput);
    await user.type(slugInput, 'core-platform-v2');
    await user.clear(descInput);
    await user.type(descInput, 'Updated engineering scope');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(updateSpy).toHaveBeenLastCalledWith('ws-1', {
      name: 'Core Platform v2',
      slug: 'core-platform-v2',
      description: 'Updated engineering scope',
    });
    expect(await screen.findByText('Changes saved')).toBeInTheDocument();
  });

  it('adds members, maps 404 userNotFound inline, updates roles, and handles last-admin guard', async () => {
    const user = userEvent.setup();
    setupAuthenticatedSettings();

    const addedChloe: WorkspaceMemberProfile = {
      id: 'mem-3',
      workspaceId: 'ws-1',
      userId: 'user-3',
      role: 'member',
      user: chloeUser,
      createdAt: '2026-12-28T14:00:00.000Z',
      updatedAt: '2026-12-28T14:00:00.000Z',
    };

    const getWorkspaceSpy = vi.spyOn(workspaceApi, 'getWorkspace');

    const addSpy = vi
      .spyOn(workspaceApi, 'addMember')
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 404,
          error: 'Not Found',
          message: 'No user account found with this email',
          details: [
            {
              field: 'email',
              code: 'userNotFound',
              message: 'No user account found with this email',
            },
          ],
        }),
      )
      .mockImplementationOnce(async () => {
        getWorkspaceSpy.mockResolvedValue({
          ...wsDetailAdmin,
          memberCount: 3,
          members: [...wsDetailAdmin.members, addedChloe],
        });
        return addedChloe;
      });

    const roleSpy = vi
      .spyOn(workspaceApi, 'updateMemberRole')
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Cannot demote the last workspace admin',
          details: [
            { field: 'role', code: 'lastAdmin', message: 'Workspace must have at least one admin' },
          ],
        }),
      )
      .mockImplementationOnce(async () => {
        const promotedBob = { ...memberBob, role: 'admin' as const };
        getWorkspaceSpy.mockResolvedValue({
          ...wsDetailAdmin,
          memberCount: 3,
          members: [memberAlice, promotedBob, addedChloe],
        });
        return promotedBob;
      });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Members (2)' })).toBeInTheDocument();

    const emailInput = screen.getByLabelText('Member email');
    await user.type(emailInput, 'missing@cadence.dev');
    await user.click(screen.getByRole('button', { name: 'Add member' }));

    expect(await screen.findByText('No user account found with this email')).toBeInTheDocument();

    await user.clear(emailInput);
    await user.type(emailInput, 'chloe@cadence.dev');
    await user.click(screen.getByRole('button', { name: 'Add member' }));

    expect(addSpy).toHaveBeenLastCalledWith('ws-1', {
      email: 'chloe@cadence.dev',
      role: 'member',
    });
    expect(await screen.findByText('Member added')).toBeInTheDocument();
    expect(screen.getByText('Chloe Lin')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Role for Alice Johnson'), 'member');
    expect(await screen.findByText('Cannot demote the last workspace admin')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Role for Bob Martinez'), 'admin');
    expect(roleSpy).toHaveBeenLastCalledWith('ws-1', 'mem-2', { role: 'admin' });
  });

  it('requires confirmation before removing a member and before deleting the workspace', async () => {
    const user = userEvent.setup();
    setupAuthenticatedSettings();
    const listSpy = vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([wsSummaryAdmin]);

    const removeSpy = vi.spyOn(workspaceApi, 'removeMember').mockResolvedValue({ removed: true });
    const deleteSpy = vi
      .spyOn(workspaceApi, 'deleteWorkspace')
      .mockResolvedValue({ deleted: true });

    render(<App />);

    expect(await screen.findByText('Bob Martinez')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Bob Martinez' }));
    expect(removeSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(removeSpy).toHaveBeenCalledWith('ws-1', 'mem-2');

    listSpy.mockResolvedValue([]);
    await user.click(screen.getByRole('button', { name: 'Delete workspace' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete workspace' });
    const deleteConfirmBtn = within(dialog).getByRole('button', { name: 'Permanently delete' });
    expect(deleteConfirmBtn).toBeDisabled();

    await user.type(within(dialog).getByLabelText('Workspace slug confirmation'), 'core-platform');
    expect(deleteConfirmBtn).toBeEnabled();
    await user.click(deleteConfirmBtn);

    expect(deleteSpy).toHaveBeenCalledWith('ws-1');
    expect(
      await screen.findByRole('heading', { name: 'Create your first workspace' }),
    ).toBeInTheDocument();
  });

  it('renders read-only settings for non-admin members and allows leaving the workspace', async () => {
    const user = userEvent.setup();
    const memberSummary: WorkspaceSummary = {
      ...wsSummaryAdmin,
      role: 'member',
    };
    const memberDetail: WorkspaceDetail = {
      ...memberSummary,
      members: [
        { ...memberBob, role: 'admin' },
        { ...memberAlice, role: 'member' },
      ],
    };

    setupAuthenticatedSettings(memberSummary, memberDetail);
    const listSpy = vi.spyOn(workspaceApi, 'listWorkspaces').mockResolvedValue([memberSummary]);

    const leaveSpy = vi.spyOn(workspaceApi, 'removeMember').mockResolvedValue({ removed: true });

    render(<App />);

    expect(
      await screen.findByText(
        /Read-only — only workspace admins can edit settings or manage members/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Workspace name')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add member' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Danger Zone' })).not.toBeInTheDocument();

    listSpy.mockResolvedValue([]);
    await user.click(screen.getByRole('button', { name: 'Leave' }));
    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(leaveSpy).toHaveBeenCalledWith('ws-1', 'mem-1');
    expect(
      await screen.findByRole('heading', { name: 'Create your first workspace' }),
    ).toBeInTheDocument();
  });
});
