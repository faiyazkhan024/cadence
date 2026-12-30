import type { SprintSummary, TaskSummary, WorkspaceDetail } from '@cadence/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api-error';
import { sprintApi } from '../../lib/sprint-api';
import { taskApi } from '../../lib/task-api';
import { workspaceApi } from '../../lib/workspace-api';
import { TaskFormModal } from './TaskFormModal';

describe('TaskFormModal', () => {
  const workspaceDetail: WorkspaceDetail = {
    id: 'ws-1',
    name: 'Core Platform',
    slug: 'core-platform',
    description: null,
    createdById: 'user-1',
    role: 'admin',
    memberCount: 2,
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
    members: [
      {
        id: 'mem-1',
        workspaceId: 'ws-1',
        userId: 'user-1',
        role: 'admin',
        user: {
          id: 'user-1',
          email: 'alice@cadence.dev',
          name: 'Alice Johnson',
          avatarUrl: null,
        },
        createdAt: '2026-12-20T00:00:00.000Z',
        updatedAt: '2026-12-20T00:00:00.000Z',
      },
      {
        id: 'mem-2',
        workspaceId: 'ws-1',
        userId: 'user-2',
        role: 'member',
        user: {
          id: 'user-2',
          email: 'bob@cadence.dev',
          name: 'Bob Martinez',
          avatarUrl: null,
        },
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
    totalTasks: 2,
    completedTasks: 1,
    incompleteTasks: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  const sampleTask: TaskSummary = {
    id: 'task-1',
    workspaceId: 'ws-1',
    sprintId: 'sp-14',
    assigneeId: 'user-2',
    reporterId: 'user-1',
    title: 'Implement Kanban drag-and-drop',
    description: 'Support optimistic column moves.',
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
    createdAt: '2026-12-30T00:00:00.000Z',
    updatedAt: '2026-12-30T00:00:00.000Z',
    assignee: workspaceDetail.members[1].user,
    reporter: workspaceDetail.members[0].user,
    sprint: { id: 'sp-14', name: 'Sprint 14 — Checkout v2', status: 'active' },
    subtaskCount: 0,
    completedSubtaskCount: 0,
    commentCount: 0,
  };

  function setupPickers() {
    vi.spyOn(sprintApi, 'listSprints').mockResolvedValue([activeSprint]);
    vi.spyOn(workspaceApi, 'getWorkspace').mockResolvedValue(workspaceDetail);
  }

  function renderModal(props: {
    task: TaskSummary | null;
    defaultStatus?: TaskSummary['status'];
    defaultSprintId?: string | null;
    onClose?: () => void;
    onSaved?: (saved: TaskSummary, mode: 'create' | 'edit') => void;
  }) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <TaskFormModal
          open
          workspaceId="ws-1"
          task={props.task}
          defaultStatus={props.defaultStatus}
          defaultSprintId={props.defaultSprintId}
          onClose={props.onClose ?? vi.fn()}
          onSaved={props.onSaved}
        />
      </QueryClientProvider>,
    );
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates a task with tags, sprint/assignee pickers, and client validation', async () => {
    const user = userEvent.setup();
    setupPickers();
    const createSpy = vi.spyOn(taskApi, 'createTask').mockResolvedValue(sampleTask);
    const onSaved = vi.fn();
    const onClose = vi.fn();

    renderModal({ task: null, defaultStatus: 'todo', onSaved, onClose });

    const dialog = screen.getByRole('dialog', { name: 'Create task' });
    expect(within(dialog).getByLabelText('Status')).toHaveValue('todo');

    await within(dialog).findByRole('option', { name: 'Sprint 14 — Checkout v2' });
    await within(dialog).findByRole('option', { name: 'Bob Martinez' });

    // Submit too-short title -> client validation blocks API
    await user.type(within(dialog).getByLabelText('Title'), 'A');
    await user.click(within(dialog).getByRole('button', { name: 'Create task' }));
    expect(
      await within(dialog).findByText('Task title must be at least 2 characters'),
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    const titleInput = within(dialog).getByLabelText('Title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Implement Kanban drag-and-drop');
    await user.type(
      within(dialog).getByLabelText('Description (optional)'),
      'Support optimistic column moves.',
    );
    await user.selectOptions(within(dialog).getByLabelText('Status'), 'in_progress');
    await user.selectOptions(within(dialog).getByLabelText('Priority'), 'high');
    await user.selectOptions(within(dialog).getByLabelText('Sprint'), 'sp-14');
    await user.selectOptions(within(dialog).getByLabelText('Assignee'), 'user-2');
    await user.type(within(dialog).getByLabelText('Due date (optional)'), '2026-12-31');
    await user.type(within(dialog).getByLabelText('Estimated hours (optional)'), '8');

    const tagInput = within(dialog).getByLabelText(/Tags/i);
    await user.type(tagInput, 'Frontend{Enter}');
    await user.type(tagInput, 'kanban,');
    await user.type(tagInput, 'stale{Backspace}');
    await user.clear(tagInput);
    await user.click(within(dialog).getByRole('button', { name: 'Create task' }));

    expect(createSpy).toHaveBeenCalledWith('ws-1', {
      title: 'Implement Kanban drag-and-drop',
      description: 'Support optimistic column moves.',
      status: 'in_progress',
      priority: 'high',
      category: 'feature',
      sprintId: 'sp-14',
      assigneeId: 'user-2',
      dueDate: '2026-12-31T00:00:00.000Z',
      estimatedHours: 8,
      actualHours: null,
      tags: ['frontend', 'kanban'],
    });
    expect(onSaved).toHaveBeenCalledWith(sampleTask, 'create');
    expect(onClose).toHaveBeenCalled();
  });

  it('maps server-side 400 field errors onto form inputs and supports editing', async () => {
    const user = userEvent.setup();
    setupPickers();

    const updateSpy = vi
      .spyOn(taskApi, 'updateTask')
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Validation failed',
          details: [
            {
              field: 'assigneeId',
              code: 'invalidAssignee',
              message: 'Assignee must be a member of this workspace',
            },
          ],
        }),
      )
      .mockResolvedValueOnce({
        ...sampleTask,
        title: 'Updated Kanban Task',
        tags: ['frontend'],
      });

    renderModal({ task: sampleTask });

    const dialog = screen.getByRole('dialog', { name: 'Edit task' });
    await within(dialog).findByRole('option', { name: 'Bob Martinez' });

    expect(within(dialog).getByLabelText('Title')).toHaveValue('Implement Kanban drag-and-drop');
    expect(within(dialog).getByLabelText('Due date (optional)')).toHaveValue('2026-12-31');
    expect(within(dialog).getByLabelText('Estimated hours (optional)')).toHaveValue(8);
    expect(within(dialog).getByLabelText('Actual hours (optional)')).toHaveValue(3.5);

    await user.click(within(dialog).getByRole('button', { name: 'Remove tag kanban' }));
    const titleInput = within(dialog).getByLabelText('Title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Updated Kanban Task');

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(
      await within(dialog).findByText('Assignee must be a member of this workspace'),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(updateSpy).toHaveBeenLastCalledWith(
      'ws-1',
      'task-1',
      expect.objectContaining({
        title: 'Updated Kanban Task',
        tags: ['frontend'],
      }),
    );
  });
});
