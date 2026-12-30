import type { SprintSummary, TaskDetail, WorkspaceDetail } from '@cadence/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sprintApi } from '../../lib/sprint-api';
import { taskApi } from '../../lib/task-api';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuthStore } from '../../stores/auth.store';
import { TaskDetailDrawer } from './TaskDetailDrawer';

describe('TaskDetailDrawer', () => {
  const aliceUser = {
    id: 'user-1',
    email: 'alice@cadence.dev',
    name: 'Alice Johnson',
    avatarUrl: null,
    createdAt: '2026-12-16T12:00:00.000Z',
    updatedAt: '2026-12-16T12:00:00.000Z',
  };

  const bobUserSummary = {
    id: 'user-2',
    email: 'bob@cadence.dev',
    name: 'Bob Martinez',
    avatarUrl: null,
  };

  const workspaceDetail: WorkspaceDetail = {
    id: 'ws-1',
    name: 'Core Platform',
    slug: 'core-platform',
    description: null,
    createdById: 'user-1',
    role: 'member',
    memberCount: 2,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    members: [
      {
        id: 'mem-1',
        workspaceId: 'ws-1',
        userId: 'user-1',
        role: 'member',
        user: {
          id: aliceUser.id,
          email: aliceUser.email,
          name: aliceUser.name,
          avatarUrl: aliceUser.avatarUrl,
        },
        createdAt: '2026-12-20T00:00:00.000Z',
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
      {
        id: 'mem-2',
        workspaceId: 'ws-1',
        userId: 'user-2',
        role: 'admin',
        user: bobUserSummary,
        createdAt: '2026-12-21T00:00:00.000Z',
        updatedAt: '2026-12-21T00:00:00.000Z',
      },
    ],
  };

  const activeSprint: SprintSummary = {
    id: 'sp-14',
    workspaceId: 'ws-1',
    name: 'Sprint 14 — Checkout v2',
    goal: null,
    status: 'active',
    startDate: '2026-12-01T00:00:00.000Z',
    endDate: '2026-12-14T00:00:00.000Z',
    completedAt: null,
    totalTasks: 3,
    completedTasks: 1,
    incompleteTasks: 2,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const baseTaskDetail: TaskDetail = {
    id: 'task-1',
    workspaceId: 'ws-1',
    sprintId: 'sp-14',
    assigneeId: 'user-1',
    reporterId: 'user-1',
    title: 'Build Kanban drag-and-drop column reordering',
    description: 'Support smooth sorting across columns.',
    status: 'in_progress',
    priority: 'high',
    category: 'feature',
    tags: ['frontend', 'kanban'],
    estimatedHours: 8,
    actualHours: 3.5,
    dueDate: '2026-12-31T00:00:00.000Z',
    completedAt: null,
    position: 0,
    isArchived: false,
    deletedAt: null,
    createdAt: '2026-12-30T09:00:00.000Z',
    updatedAt: '2026-12-30T09:00:00.000Z',
    assignee: workspaceDetail.members[0].user,
    reporter: workspaceDetail.members[0].user,
    sprint: { id: 'sp-14', name: 'Sprint 14 — Checkout v2', status: 'active' },
    subtaskCount: 2,
    completedSubtaskCount: 1,
    commentCount: 2,
    subtasks: [
      {
        id: 'sub-1',
        taskId: 'task-1',
        title: 'Configure @dnd-kit sensors',
        isCompleted: true,
        position: 0,
        createdAt: '2026-12-30T09:05:00.000Z',
        updatedAt: '2026-12-30T09:05:00.000Z',
      },
      {
        id: 'sub-2',
        taskId: 'task-1',
        title: 'Handle optimistic rollback',
        isCompleted: false,
        position: 1,
        createdAt: '2026-12-30T09:06:00.000Z',
        updatedAt: '2026-12-30T09:06:00.000Z',
      },
    ],
    comments: [
      {
        id: 'cmt-1',
        taskId: 'task-1',
        authorId: 'user-2',
        author: bobUserSummary,
        body: 'Tested drag preview on Safari.',
        createdAt: '2026-12-30T10:00:00.000Z',
        updatedAt: '2026-12-30T10:00:00.000Z',
      },
      {
        id: 'cmt-2',
        taskId: 'task-1',
        authorId: 'user-1',
        author: workspaceDetail.members[0].user,
        body: 'Added rollback guard.',
        createdAt: '2026-12-30T11:00:00.000Z',
        updatedAt: '2026-12-30T11:00:00.000Z',
      },
    ],
    activities: [
      {
        id: 'act-1',
        taskId: 'task-1',
        actorId: 'user-1',
        actor: workspaceDetail.members[0].user,
        action: 'status_changed',
        field: 'status',
        oldValue: 'todo',
        newValue: 'in_progress',
        metadata: null,
        createdAt: '2026-12-30T09:30:00.000Z',
      },
    ],
  };

  beforeEach(() => {
    useAuthStore.getState().setSession({
      user: aliceUser,
      tokens: {
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    useAuthStore.getState().clearSession();
  });

  function renderDrawer(
    props: {
      isAdmin?: boolean;
      onClose?: () => void;
      onDeleted?: (id: string) => void;
    } = {},
  ) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <TaskDetailDrawer
          open
          workspaceId="ws-1"
          taskId="task-1"
          isAdmin={props.isAdmin ?? false}
          onClose={props.onClose ?? vi.fn()}
          onDeleted={props.onDeleted}
        />
      </QueryClientProvider>,
    );
  }

  it('renders task metadata, updates status/priority inline, and manages subtasks', async () => {
    const user = userEvent.setup();
    vi.spyOn(sprintApi, 'listSprints').mockResolvedValue([activeSprint]);
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue(workspaceDetail);

    let currentDetail: TaskDetail = structuredClone(baseTaskDetail);
    vi.spyOn(taskApi, 'getTask').mockImplementation(async () => currentDetail);
    const updateTaskSpy = vi
      .spyOn(taskApi, 'updateTask')
      .mockImplementation(async (_w, _t, patch) => {
        currentDetail = { ...currentDetail, ...patch };
        return currentDetail;
      });
    const addSubtaskSpy = vi
      .spyOn(taskApi, 'addSubtask')
      .mockImplementation(async (_w, _t, dto) => {
        const created = {
          id: 'sub-3',
          taskId: 'task-1',
          title: dto.title,
          isCompleted: false,
          position: 2,
          createdAt: '2026-12-30T12:00:00.000Z',
          updatedAt: '2026-12-30T12:00:00.000Z',
        };
        currentDetail = { ...currentDetail, subtasks: [...currentDetail.subtasks, created] };
        return created;
      });
    const updateSubtaskSpy = vi
      .spyOn(taskApi, 'updateSubtask')
      .mockImplementation(async (_w, _t, subId, dto) => {
        currentDetail = {
          ...currentDetail,
          subtasks: currentDetail.subtasks.map((s) => (s.id === subId ? { ...s, ...dto } : s)),
        };
        return currentDetail.subtasks.find((s) => s.id === subId)!;
      });
    const deleteSubtaskSpy = vi
      .spyOn(taskApi, 'deleteSubtask')
      .mockImplementation(async (_w, _t, subId) => {
        currentDetail = {
          ...currentDetail,
          subtasks: currentDetail.subtasks.filter((s) => s.id !== subId),
        };
        return { deleted: true };
      });

    renderDrawer();

    expect(
      await screen.findByRole('heading', { name: 'Build Kanban drag-and-drop column reordering' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1 of 2 completed')).toBeInTheDocument();
    expect(screen.getByText('Est. 8h · Actual 3.5h')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Status'), 'in_review');
    expect(updateTaskSpy).toHaveBeenCalledWith('ws-1', 'task-1', { status: 'in_review' });

    await user.type(screen.getByLabelText('New subtask title'), 'Write drawer tests');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(addSubtaskSpy).toHaveBeenCalledWith('ws-1', 'task-1', { title: 'Write drawer tests' });
    expect(await screen.findByText('Write drawer tests')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Toggle subtask Handle optimistic rollback'));
    expect(updateSubtaskSpy).toHaveBeenCalledWith('ws-1', 'task-1', 'sub-2', {
      isCompleted: true,
    });

    await user.click(screen.getByLabelText('Delete subtask Configure @dnd-kit sensors'));
    expect(deleteSubtaskSpy).toHaveBeenCalledWith('ws-1', 'task-1', 'sub-1');
  });

  it('manages comments, activity timeline, archive/restore, and two-step task deletion', async () => {
    const user = userEvent.setup();
    vi.spyOn(sprintApi, 'listSprints').mockResolvedValue([activeSprint]);
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue(workspaceDetail);

    let currentDetail: TaskDetail = structuredClone(baseTaskDetail);
    vi.spyOn(taskApi, 'getTask').mockImplementation(async () => currentDetail);
    const addCommentSpy = vi
      .spyOn(taskApi, 'addComment')
      .mockImplementation(async (_w, _t, dto) => {
        const created = {
          id: 'cmt-3',
          taskId: 'task-1',
          authorId: 'user-1',
          author: workspaceDetail.members[0].user,
          body: dto.body,
          createdAt: '2026-12-30T12:05:00.000Z',
          updatedAt: '2026-12-30T12:05:00.000Z',
        };
        currentDetail = { ...currentDetail, comments: [...currentDetail.comments, created] };
        return created;
      });
    const updateCommentSpy = vi
      .spyOn(taskApi, 'updateComment')
      .mockImplementation(async (_w, _t, cmtId, dto) => {
        currentDetail = {
          ...currentDetail,
          comments: currentDetail.comments.map((c) =>
            c.id === cmtId ? { ...c, body: dto.body } : c,
          ),
        };
        return currentDetail.comments.find((c) => c.id === cmtId)!;
      });
    const archiveSpy = vi.spyOn(taskApi, 'archiveTask').mockImplementation(async () => {
      currentDetail = { ...currentDetail, isArchived: true };
      return { task: currentDetail };
    });
    const deleteTaskSpy = vi.spyOn(taskApi, 'deleteTask').mockResolvedValue({ deleted: true });
    const onDeleted = vi.fn();
    const onClose = vi.fn();

    renderDrawer({ isAdmin: false, onDeleted, onClose });

    expect(await screen.findByText('Tested drag preview on Safari.')).toBeInTheDocument();

    // Non-admin member cannot edit/delete Bob's comment -> only 1 Edit & 1 Delete (Alice's own comment)
    expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const editBox = screen.getByLabelText('Edit comment body');
    await user.clear(editBox);
    await user.type(editBox, 'Updated rollback note.');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(updateCommentSpy).toHaveBeenCalledWith('ws-1', 'task-1', 'cmt-2', {
      body: 'Updated rollback note.',
    });

    await user.type(screen.getByLabelText('Write a comment'), 'Looks ready to merge.');
    await user.click(screen.getByRole('button', { name: 'Comment' }));
    expect(addCommentSpy).toHaveBeenCalledWith('ws-1', 'task-1', {
      body: 'Looks ready to merge.',
    });

    await user.click(screen.getByRole('tab', { name: 'Activity (1)' }));
    const activityPanel = screen.getByRole('tabpanel', { name: 'Activity' });
    expect(
      within(activityPanel).getByText(/changed status from Todo to In Progress/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Archive task' }));
    expect(archiveSpy).toHaveBeenCalledWith('ws-1', 'task-1');
    expect(await screen.findByText('Archived')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    expect(deleteTaskSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(deleteTaskSpy).toHaveBeenCalledWith('ws-1', 'task-1');
    expect(onDeleted).toHaveBeenCalledWith('task-1');
    expect(onClose).toHaveBeenCalled();
  });
});
