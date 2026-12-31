import { randomUUID } from 'node:crypto';
import type {
  SprintSummary,
  Subtask,
  TaskActivity,
  TaskAnalyticsResponse,
  TaskCategory,
  TaskComment,
  TaskDetail,
  TaskPriority,
  TaskStatus,
  TaskSummary,
  UserProfile,
  WorkspaceDetail,
  WorkspaceSummary,
} from '@cadence/shared-types';
import type { Page, Route } from '@playwright/test';

interface StoredTaskRecord extends TaskSummary {
  subtasks: Subtask[];
  comments: TaskComment[];
  activities: TaskActivity[];
}

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

export async function installCadenceMockApi(page: Page): Promise<void> {
  let currentUser: UserProfile | null = null;
  const workspaces = new Map<string, WorkspaceDetail>();
  const sprints = new Map<string, SprintSummary>();
  const tasks = new Map<string, StoredTaskRecord>();

  const toWorkspaceSummary = (ws: WorkspaceDetail): WorkspaceSummary => ({
    id: ws.id,
    name: ws.name,
    slug: ws.slug,
    description: ws.description,
    createdById: ws.createdById,
    role: ws.role,
    memberCount: ws.memberCount,
    createdAt: ws.createdAt,
    updatedAt: ws.updatedAt,
  });

  const toTaskSummary = (task: StoredTaskRecord): TaskSummary => {
    const { subtasks, comments, activities: _activities, ...rest } = task;
    return {
      ...rest,
      subtaskCount: subtasks.length,
      completedSubtaskCount: subtasks.filter((item) => item.isCompleted).length,
      commentCount: comments.length,
    };
  };

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const method = req.method();
    const body = req.postData() ? (req.postDataJSON() as Record<string, unknown>) : {};
    const now = new Date().toISOString();

    if (method === 'GET' && path === '/health') {
      return json(route, {
        status: 'ok',
        timestamp: now,
        uptime: 120,
        version: '0.1.0',
        services: { api: 'up', database: 'up' },
      });
    }

    if (method === 'POST' && path === '/auth/register') {
      currentUser = {
        id: randomUUID(),
        email: String(body.email),
        name: String(body.name),
        avatarUrl: null,
        createdAt: now,
        updatedAt: now,
      };
      return json(
        route,
        {
          user: currentUser,
          tokens: {
            accessToken: 'e2e-access-token',
            refreshToken: 'e2e-refresh-token',
            tokenType: 'Bearer',
            expiresIn: 900,
          },
        },
        201,
      );
    }

    if (method === 'POST' && path === '/auth/logout') {
      currentUser = null;
      return json(route, { loggedOut: true });
    }

    if (method === 'GET' && path === '/users/me') {
      if (!currentUser) {
        return json(route, { statusCode: 401, message: 'Unauthorized' }, 401);
      }
      return json(route, currentUser);
    }

    if (method === 'GET' && path === '/workspaces') {
      return json(route, Array.from(workspaces.values()).map(toWorkspaceSummary));
    }

    if (method === 'POST' && path === '/workspaces') {
      const wsId = randomUUID();
      const name = String(body.name ?? 'Workspace');
      const slug =
        typeof body.slug === 'string' && body.slug
          ? body.slug
          : name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const detail: WorkspaceDetail = {
        id: wsId,
        name,
        slug,
        description: typeof body.description === 'string' ? body.description : null,
        createdById: currentUser?.id ?? null,
        role: 'admin',
        memberCount: 1,
        createdAt: now,
        updatedAt: now,
        members: currentUser
          ? [
              {
                id: randomUUID(),
                workspaceId: wsId,
                userId: currentUser.id,
                role: 'admin',
                user: {
                  id: currentUser.id,
                  email: currentUser.email,
                  name: currentUser.name,
                  avatarUrl: currentUser.avatarUrl,
                },
                createdAt: now,
                updatedAt: now,
              },
            ]
          : [],
      };
      workspaces.set(wsId, detail);
      return json(route, detail, 201);
    }

    const wsDetailMatch = path.match(/^\/workspaces\/([^/]+)$/);
    if (wsDetailMatch && method === 'GET') {
      const ws = workspaces.get(wsDetailMatch[1]);
      if (!ws) return json(route, { message: 'Workspace not found' }, 404);
      return json(route, ws);
    }

    const sprintsListMatch = path.match(/^\/workspaces\/([^/]+)\/sprints$/);
    if (sprintsListMatch) {
      const workspaceId = sprintsListMatch[1];
      if (method === 'GET') {
        const list = Array.from(sprints.values()).filter((s) => s.workspaceId === workspaceId);
        return json(route, list);
      }
      if (method === 'POST') {
        const sprint: SprintSummary = {
          id: randomUUID(),
          workspaceId,
          name: String(body.name),
          goal: typeof body.goal === 'string' ? body.goal : null,
          status: 'planned',
          startDate: typeof body.startDate === 'string' ? body.startDate : null,
          endDate: typeof body.endDate === 'string' ? body.endDate : null,
          completedAt: null,
          totalTasks: 0,
          completedTasks: 0,
          incompleteTasks: 0,
          createdAt: now,
          updatedAt: now,
        };
        sprints.set(sprint.id, sprint);
        return json(route, sprint, 201);
      }
    }

    const sprintActivateMatch = path.match(/^\/workspaces\/([^/]+)\/sprints\/([^/]+)\/activate$/);
    if (sprintActivateMatch && method === 'POST') {
      const sprint = sprints.get(sprintActivateMatch[2]);
      if (!sprint) return json(route, { message: 'Sprint not found' }, 404);
      const updated: SprintSummary = { ...sprint, status: 'active', updatedAt: now };
      sprints.set(updated.id, updated);
      return json(route, updated);
    }

    const analyticsMatch = path.match(/^\/workspaces\/([^/]+)\/tasks\/analytics$/);
    if (analyticsMatch && method === 'GET') {
      const workspaceId = analyticsMatch[1];
      const wsTasks = Array.from(tasks.values()).filter(
        (t) => t.workspaceId === workspaceId && !t.isArchived,
      );
      const wsSprints = Array.from(sprints.values()).filter((s) => s.workspaceId === workspaceId);
      const activeSprint = wsSprints.find((s) => s.status === 'active') ?? wsSprints[0] ?? null;

      const byStatus: TaskStatus[] = [
        'backlog',
        'todo',
        'in_progress',
        'in_review',
        'completed',
        'cancelled',
      ];
      const byPriority: TaskPriority[] = ['low', 'medium', 'high', 'critical'];
      const byCategory: TaskCategory[] = ['feature', 'bug', 'improvement', 'chore', 'docs'];

      const completedTasks = wsTasks.filter((t) => t.status === 'completed').length;
      const inProgressTasks = wsTasks.filter((t) => t.status === 'in_progress').length;
      const totalEstimated = wsTasks.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0);
      const totalActual = wsTasks.reduce((sum, t) => sum + (t.actualHours ?? 0), 0);

      const response: TaskAnalyticsResponse = {
        scope: { workspaceId, sprintId: null, includeArchived: false },
        kpis: {
          totalTasks: wsTasks.length,
          completedTasks,
          inProgressTasks,
          overdueTasks: 0,
          completionRate:
            wsTasks.length === 0 ? 0 : Math.round((completedTasks / wsTasks.length) * 1000) / 10,
          totalEstimatedHours: totalEstimated,
          totalActualHours: totalActual,
          completedEstimatedHours: 0,
          completedActualHours: 0,
        },
        byStatus: byStatus.map((status) => ({
          status,
          count: wsTasks.filter((t) => t.status === status).length,
        })),
        byPriority: byPriority.map((priority) => ({
          priority,
          count: wsTasks.filter((t) => t.priority === priority).length,
        })),
        byCategory: byCategory.map((category) => ({
          category,
          count: wsTasks.filter((t) => t.category === category).length,
        })),
        sprintVelocity: wsSprints.map((s) => ({
          sprintId: s.id,
          name: s.name,
          status: s.status,
          startDate: s.startDate,
          endDate: s.endDate,
          completedAt: s.completedAt,
          totalTasks: wsTasks.filter((t) => t.sprintId === s.id).length,
          completedTasks: wsTasks.filter((t) => t.sprintId === s.id && t.status === 'completed')
            .length,
          estimatedHours: wsTasks
            .filter((t) => t.sprintId === s.id)
            .reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0),
          actualHours: wsTasks
            .filter((t) => t.sprintId === s.id)
            .reduce((sum, t) => sum + (t.actualHours ?? 0), 0),
        })),
        burndown:
          activeSprint && activeSprint.startDate && activeSprint.endDate
            ? {
                sprintId: activeSprint.id,
                sprintName: activeSprint.name,
                sprintStatus: activeSprint.status,
                startDate: activeSprint.startDate,
                endDate: activeSprint.endDate,
                totalTasks: wsTasks.length,
                totalEstimatedHours: totalEstimated,
                points: [
                  {
                    date: activeSprint.startDate.slice(0, 10),
                    idealRemainingTasks: wsTasks.length,
                    actualRemainingTasks: wsTasks.length,
                    idealRemainingHours: totalEstimated,
                    actualRemainingHours: totalEstimated,
                  },
                  {
                    date: activeSprint.endDate.slice(0, 10),
                    idealRemainingTasks: 0,
                    actualRemainingTasks: null,
                    idealRemainingHours: 0,
                    actualRemainingHours: null,
                  },
                ],
              }
            : null,
      };
      return json(route, response);
    }

    const tasksListMatch = path.match(/^\/workspaces\/([^/]+)\/tasks$/);
    if (tasksListMatch) {
      const workspaceId = tasksListMatch[1];
      if (method === 'GET') {
        const search = (url.searchParams.get('search') ?? '').toLowerCase();
        const filtered = Array.from(tasks.values())
          .filter((t) => t.workspaceId === workspaceId && !t.isArchived)
          .filter((t) =>
            search
              ? t.title.toLowerCase().includes(search) ||
                (t.description ?? '').toLowerCase().includes(search) ||
                t.tags.some((tag) => tag.includes(search))
              : true,
          )
          .sort((a, b) => a.position - b.position);

        return json(route, {
          items: filtered.map(toTaskSummary),
          meta: {
            page: 1,
            limit: Number(url.searchParams.get('limit') ?? '20'),
            total: filtered.length,
            totalPages: filtered.length > 0 ? 1 : 0,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        });
      }
      if (method === 'POST') {
        const status = (body.status as TaskStatus | undefined) ?? 'backlog';
        const sprintId = typeof body.sprintId === 'string' && body.sprintId ? body.sprintId : null;
        const sprint = sprintId ? sprints.get(sprintId) : null;
        const colTasks = Array.from(tasks.values()).filter(
          (t) => t.workspaceId === workspaceId && t.status === status,
        );
        const task: StoredTaskRecord = {
          id: randomUUID(),
          workspaceId,
          sprintId,
          assigneeId: typeof body.assigneeId === 'string' ? body.assigneeId : null,
          reporterId: currentUser?.id ?? null,
          title: String(body.title),
          description: typeof body.description === 'string' ? body.description : null,
          status,
          priority: (body.priority as TaskPriority | undefined) ?? 'medium',
          category: (body.category as TaskCategory | undefined) ?? 'feature',
          tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
          estimatedHours: typeof body.estimatedHours === 'number' ? body.estimatedHours : null,
          actualHours: typeof body.actualHours === 'number' ? body.actualHours : null,
          dueDate: typeof body.dueDate === 'string' ? body.dueDate : null,
          completedAt: status === 'completed' ? now : null,
          position: colTasks.length,
          isArchived: false,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          assignee: null,
          reporter: currentUser
            ? {
                id: currentUser.id,
                email: currentUser.email,
                name: currentUser.name,
                avatarUrl: currentUser.avatarUrl,
              }
            : null,
          sprint: sprint ? { id: sprint.id, name: sprint.name, status: sprint.status } : null,
          subtaskCount: 0,
          completedSubtaskCount: 0,
          commentCount: 0,
          subtasks: [],
          comments: [],
          activities: [
            {
              id: randomUUID(),
              taskId: '',
              actorId: currentUser?.id ?? null,
              actor: currentUser
                ? {
                    id: currentUser.id,
                    email: currentUser.email,
                    name: currentUser.name,
                    avatarUrl: currentUser.avatarUrl,
                  }
                : null,
              action: 'created',
              field: null,
              oldValue: null,
              newValue: String(body.title),
              metadata: null,
              createdAt: now,
            },
          ],
        };
        task.activities[0].taskId = task.id;
        tasks.set(task.id, task);
        return json(route, toTaskSummary(task), 201);
      }
    }

    const taskMoveMatch = path.match(/^\/workspaces\/([^/]+)\/tasks\/([^/]+)\/move$/);
    if (taskMoveMatch && method === 'PATCH') {
      const task = tasks.get(taskMoveMatch[2]);
      if (!task) return json(route, { message: 'Task not found' }, 404);
      const nextStatus = body.status as TaskStatus;
      const nextPos = Number(body.position ?? 0);
      const targetSiblings = Array.from(tasks.values())
        .filter(
          (t) => t.workspaceId === task.workspaceId && t.status === nextStatus && t.id !== task.id,
        )
        .sort((a, b) => a.position - b.position);
      const clamped = Math.max(0, Math.min(nextPos, targetSiblings.length));
      targetSiblings.splice(clamped, 0, task);
      targetSiblings.forEach((item, idx) => {
        item.status = nextStatus;
        item.position = idx;
        item.completedAt = nextStatus === 'completed' ? (item.completedAt ?? now) : null;
        tasks.set(item.id, item);
      });
      return json(route, {
        task: toTaskSummary(task),
        columnTasks: targetSiblings.map((item) => ({
          id: item.id,
          status: item.status,
          position: item.position,
        })),
      });
    }

    const taskDetailMatch = path.match(/^\/workspaces\/([^/]+)\/tasks\/([^/]+)$/);
    if (taskDetailMatch && method === 'GET') {
      const task = tasks.get(taskDetailMatch[2]);
      if (!task) return json(route, { message: 'Task not found' }, 404);
      const detail: TaskDetail = {
        ...toTaskSummary(task),
        subtasks: task.subtasks,
        comments: task.comments,
        activities: task.activities,
      };
      return json(route, detail);
    }

    const subtasksCreateMatch = path.match(/^\/workspaces\/([^/]+)\/tasks\/([^/]+)\/subtasks$/);
    if (subtasksCreateMatch && method === 'POST') {
      const task = tasks.get(subtasksCreateMatch[2]);
      if (!task) return json(route, { message: 'Task not found' }, 404);
      const subtask: Subtask = {
        id: randomUUID(),
        taskId: task.id,
        title: String(body.title),
        isCompleted: false,
        position: task.subtasks.length,
        createdAt: now,
        updatedAt: now,
      };
      task.subtasks.push(subtask);
      return json(route, subtask, 201);
    }

    const subtaskUpdateMatch = path.match(
      /^\/workspaces\/([^/]+)\/tasks\/([^/]+)\/subtasks\/([^/]+)$/,
    );
    if (subtaskUpdateMatch && method === 'PATCH') {
      const task = tasks.get(subtaskUpdateMatch[2]);
      const subtask = task?.subtasks.find((s) => s.id === subtaskUpdateMatch[3]);
      if (!subtask) return json(route, { message: 'Subtask not found' }, 404);
      if (typeof body.isCompleted === 'boolean') subtask.isCompleted = body.isCompleted;
      if (typeof body.title === 'string') subtask.title = body.title;
      return json(route, subtask);
    }

    const commentCreateMatch = path.match(/^\/workspaces\/([^/]+)\/tasks\/([^/]+)\/comments$/);
    if (commentCreateMatch && method === 'POST') {
      const task = tasks.get(commentCreateMatch[2]);
      if (!task) return json(route, { message: 'Task not found' }, 404);
      const comment: TaskComment = {
        id: randomUUID(),
        taskId: task.id,
        authorId: currentUser?.id ?? null,
        author: currentUser
          ? {
              id: currentUser.id,
              email: currentUser.email,
              name: currentUser.name,
              avatarUrl: currentUser.avatarUrl,
            }
          : null,
        body: String(body.body),
        createdAt: now,
        updatedAt: now,
      };
      task.comments.push(comment);
      return json(route, comment, 201);
    }

    return json(route, { message: `Unhandled mock route: ${method} ${path}` }, 404);
  });
}
