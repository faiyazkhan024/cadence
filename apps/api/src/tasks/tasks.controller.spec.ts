import { randomUUID } from 'node:crypto';
import type {
  SprintStatus,
  TaskActivityAction,
  TaskCategory,
  TaskPriority,
  TaskStatus,
  WorkspaceRole,
} from '@cadence/shared-types';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { configureApp } from '../app.setup';
import { PrismaService } from '../prisma/prisma.service';

interface StoredUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredRefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

interface StoredWorkspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredSprint {
  id: string;
  workspaceId: string;
  name: string;
  goal: string | null;
  status: SprintStatus;
  startDate: Date | null;
  endDate: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredTask {
  id: string;
  workspaceId: string;
  sprintId: string | null;
  assigneeId: string | null;
  reporterId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  tags: string[];
  estimatedHours: number | null;
  actualHours: number | null;
  dueDate: Date | null;
  completedAt: Date | null;
  position: number;
  isArchived: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredSubtask {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredComment {
  id: string;
  taskId: string;
  authorId: string | null;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

interface StoredActivity {
  id: string;
  taskId: string;
  actorId: string | null;
  action: TaskActivityAction;
  field: string | null;
  oldValue: string | null;
  newValue: string | null;
  metadata: unknown;
  createdAt: Date;
}

function projectSelect<T extends object>(record: T, select?: Record<string, unknown>): Partial<T> {
  if (!select) return record;
  const source = record as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled === true && key in source) {
      result[key] = source[key];
    }
  }
  return result as Partial<T>;
}

function createInMemoryPrismaMock() {
  const users = new Map<string, StoredUser>();
  const refreshTokens = new Map<string, StoredRefreshToken>();
  const workspaces = new Map<string, StoredWorkspace>();
  const members = new Map<string, StoredMember>();
  const sprints = new Map<string, StoredSprint>();
  const tasks = new Map<string, StoredTask>();
  const subtasks = new Map<string, StoredSubtask>();
  const comments = new Map<string, StoredComment>();
  const activities = new Map<string, StoredActivity>();

  const toPickedUser = (userId: string | null) => {
    if (!userId) return null;
    const found = users.get(userId);
    if (!found) return null;
    return {
      id: found.id,
      email: found.email,
      name: found.name,
      avatarUrl: found.avatarUrl,
    };
  };

  const formatTaskWithRelations = (item: StoredTask, include?: Record<string, unknown>) => {
    if (!include) return item;

    const itemSubtasks = Array.from(subtasks.values())
      .filter((s) => s.taskId === item.id)
      .sort((a, b) => a.position - b.position || a.createdAt.getTime() - b.createdAt.getTime());

    const itemComments = Array.from(comments.values())
      .filter((c) => c.taskId === item.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((c) => ({ ...c, author: toPickedUser(c.authorId) }));

    const itemActivities = Array.from(activities.values())
      .filter((a) => a.taskId === item.id)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((a) => ({ ...a, actor: toPickedUser(a.actorId) }));

    const foundSprint = item.sprintId ? (sprints.get(item.sprintId) ?? null) : null;

    return {
      ...item,
      assignee: toPickedUser(item.assigneeId),
      reporter: toPickedUser(item.reporterId),
      sprint: foundSprint
        ? { id: foundSprint.id, name: foundSprint.name, status: foundSprint.status }
        : null,
      ...(include.comments ? { comments: itemComments } : {}),
      ...(include.activities ? { activities: itemActivities } : {}),
      subtasks: include.comments
        ? itemSubtasks
        : itemSubtasks.map((s) => ({ isCompleted: s.isCompleted })),
      ...(include._count ? { _count: { comments: itemComments.length } } : {}),
    };
  };

  const matchesTaskWhere = (item: StoredTask, where: Record<string, unknown>): boolean => {
    if (where.workspaceId && item.workspaceId !== where.workspaceId) return false;
    if ('deletedAt' in where && where.deletedAt === null && item.deletedAt !== null) return false;
    if ('isArchived' in where && item.isArchived !== where.isArchived) return false;
    if (where.id && typeof where.id === 'object') {
      const idFilter = where.id as { not?: string };
      if (idFilter.not && item.id === idFilter.not) return false;
    } else if (where.id && item.id !== where.id) {
      return false;
    }

    if (where.status && typeof where.status === 'object') {
      const statusFilter = where.status as {
        in?: TaskStatus[];
        notIn?: TaskStatus[];
        not?: TaskStatus;
      };
      if (statusFilter.in && !statusFilter.in.includes(item.status)) return false;
      if (statusFilter.notIn && statusFilter.notIn.includes(item.status)) return false;
      if (statusFilter.not && item.status === statusFilter.not) return false;
    } else if (where.status && item.status !== where.status) {
      return false;
    }

    if (where.priority && typeof where.priority === 'object') {
      const priorityFilter = where.priority as { in?: TaskPriority[] };
      if (priorityFilter.in && !priorityFilter.in.includes(item.priority)) return false;
    }

    if (where.category && typeof where.category === 'object') {
      const catFilter = where.category as { in?: TaskCategory[] };
      if (catFilter.in && !catFilter.in.includes(item.category)) return false;
    }

    if (where.tags && typeof where.tags === 'object') {
      const tagFilter = where.tags as { has?: string };
      if (tagFilter.has && !item.tags.includes(tagFilter.has)) return false;
    }

    if ('assigneeId' in where && item.assigneeId !== where.assigneeId) return false;
    if ('sprintId' in where) {
      const sprintWhere = where.sprintId;
      if (sprintWhere && typeof sprintWhere === 'object' && 'in' in sprintWhere) {
        const list = (sprintWhere as { in: string[] }).in;
        if (!item.sprintId || !list.includes(item.sprintId)) return false;
      } else if (sprintWhere && typeof sprintWhere === 'object' && 'not' in sprintWhere) {
        const excluded = (sprintWhere as { not: string | null }).not;
        if (item.sprintId === excluded) return false;
      } else if (item.sprintId !== sprintWhere) {
        return false;
      }
    }

    if (where.dueDate && typeof where.dueDate === 'object' && 'lt' in where.dueDate) {
      const ltDate = (where.dueDate as { lt: Date }).lt;
      if (!item.dueDate || item.dueDate >= ltDate) return false;
    }

    if (Array.isArray(where.OR)) {
      const matchedOr = where.OR.some((clause: Record<string, unknown>) => {
        if (clause.title && typeof clause.title === 'object') {
          const contains = String(
            (clause.title as { contains?: string }).contains ?? '',
          ).toLowerCase();
          return item.title.toLowerCase().includes(contains);
        }
        if (clause.description && typeof clause.description === 'object') {
          const contains = String(
            (clause.description as { contains?: string }).contains ?? '',
          ).toLowerCase();
          return (item.description ?? '').toLowerCase().includes(contains);
        }
        if (clause.tags && typeof clause.tags === 'object') {
          const has = String((clause.tags as { has?: string }).has ?? '').toLowerCase();
          return item.tags.includes(has);
        }
        return false;
      });
      if (!matchedOr) return false;
    }

    return true;
  };

  const user = {
    findUnique: jest.fn(
      async ({
        where,
        select,
      }: {
        where: { id?: string; email?: string };
        select?: Record<string, boolean>;
      }) => {
        let found: StoredUser | null = null;
        if (where.id) found = users.get(where.id) ?? null;
        else if (where.email) {
          for (const entry of users.values()) {
            if (entry.email === where.email) {
              found = entry;
              break;
            }
          }
        }
        return found ? projectSelect(found, select) : null;
      },
    ),
    create: jest.fn(
      async ({
        data,
      }: {
        data: { email: string; name: string; passwordHash: string; avatarUrl?: string | null };
      }) => {
        const now = new Date();
        const created: StoredUser = {
          id: randomUUID(),
          email: data.email,
          name: data.name,
          passwordHash: data.passwordHash,
          avatarUrl: data.avatarUrl ?? null,
          createdAt: now,
          updatedAt: now,
        };
        users.set(created.id, created);
        return created;
      },
    ),
  };

  const refreshToken = {
    create: jest.fn(
      async ({ data }: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
        const created: StoredRefreshToken = {
          id: randomUUID(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: data.expiresAt,
          revokedAt: null,
          createdAt: new Date(),
        };
        refreshTokens.set(created.id, created);
        return created;
      },
    ),
  };

  const workspace = {
    findUnique: jest.fn(
      async ({
        where,
        select,
      }: {
        where: { id?: string; slug?: string };
        select?: Record<string, unknown>;
      }) => {
        let found: StoredWorkspace | null = null;
        if (where.id) found = workspaces.get(where.id) ?? null;
        else if (where.slug) {
          for (const ws of workspaces.values()) {
            if (ws.slug === where.slug) {
              found = ws;
              break;
            }
          }
        }
        if (!found) return null;
        if (select?.members && typeof select.members === 'object') {
          const memberFilter = (select.members as { where?: { userId?: string } }).where;
          const matchedMembers = Array.from(members.values()).filter(
            (m) =>
              m.workspaceId === found!.id &&
              (!memberFilter?.userId || m.userId === memberFilter.userId),
          );
          return { id: found.id, members: matchedMembers };
        }
        return select ? projectSelect(found, select) : found;
      },
    ),
    create: jest.fn(
      async ({
        data,
      }: {
        data: {
          name: string;
          slug: string;
          description: string | null;
          createdById: string;
          members?: { create: { userId: string; role: WorkspaceRole } };
        };
      }) => {
        const now = new Date();
        const created: StoredWorkspace = {
          id: randomUUID(),
          name: data.name,
          slug: data.slug,
          description: data.description,
          createdById: data.createdById,
          createdAt: now,
          updatedAt: now,
        };
        workspaces.set(created.id, created);

        const createdMembers: Array<StoredMember & { user: Record<string, unknown> }> = [];
        if (data.members?.create) {
          const mem: StoredMember = {
            id: randomUUID(),
            workspaceId: created.id,
            userId: data.members.create.userId,
            role: data.members.create.role,
            createdAt: now,
            updatedAt: now,
          };
          members.set(mem.id, mem);
          const foundUser = users.get(mem.userId)!;
          createdMembers.push({
            ...mem,
            user: {
              id: foundUser.id,
              email: foundUser.email,
              name: foundUser.name,
              avatarUrl: foundUser.avatarUrl,
            },
          });
        }
        return {
          ...created,
          members: createdMembers,
          _count: { members: createdMembers.length },
        };
      },
    ),
  };

  const workspaceMember = {
    findUnique: jest.fn(
      async ({
        where,
      }: {
        where: { workspaceId_userId: { workspaceId: string; userId: string } };
      }) => {
        const { workspaceId, userId } = where.workspaceId_userId;
        for (const m of members.values()) {
          if (m.workspaceId === workspaceId && m.userId === userId) {
            return m;
          }
        }
        return null;
      },
    ),
    create: jest.fn(
      async ({
        data,
        include,
      }: {
        data: { workspaceId: string; userId: string; role: WorkspaceRole };
        include?: { user?: unknown };
      }) => {
        const now = new Date();
        const created: StoredMember = {
          id: randomUUID(),
          workspaceId: data.workspaceId,
          userId: data.userId,
          role: data.role,
          createdAt: now,
          updatedAt: now,
        };
        members.set(created.id, created);
        return include?.user ? { ...created, user: toPickedUser(created.userId) } : created;
      },
    ),
  };

  const sprint = {
    findMany: jest.fn(
      async ({ where }: { where: { workspaceId: string; status?: SprintStatus } }) =>
        Array.from(sprints.values()).filter(
          (s) =>
            s.workspaceId === where.workspaceId && (!where.status || s.status === where.status),
        ),
    ),
    findFirst: jest.fn(
      async ({
        where,
      }: {
        where: { id?: string | { not: string }; workspaceId: string; status?: SprintStatus };
      }) => {
        for (const item of sprints.values()) {
          if (item.workspaceId !== where.workspaceId) continue;
          if (typeof where.id === 'string' && item.id !== where.id) continue;
          if (typeof where.id === 'object' && item.id === where.id.not) continue;
          if (where.status && item.status !== where.status) continue;
          return item;
        }
        return null;
      },
    ),
    create: jest.fn(
      async ({
        data,
      }: {
        data: {
          workspaceId: string;
          name: string;
          goal: string | null;
          status: SprintStatus;
          startDate: Date | null;
          endDate: Date | null;
        };
      }) => {
        const now = new Date();
        const created: StoredSprint = {
          id: randomUUID(),
          workspaceId: data.workspaceId,
          name: data.name,
          goal: data.goal,
          status: data.status,
          startDate: data.startDate,
          endDate: data.endDate,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        sprints.set(created.id, created);
        return created;
      },
    ),
    update: jest.fn(
      async ({ where, data }: { where: { id: string }; data: Partial<StoredSprint> }) => {
        const existing = sprints.get(where.id)!;
        const updated: StoredSprint = { ...existing, ...data, updatedAt: new Date() };
        sprints.set(updated.id, updated);
        return updated;
      },
    ),
  };

  const task = {
    findMany: jest.fn(
      async ({
        where,
        include,
        select,
        orderBy,
        skip = 0,
        take,
      }: {
        where: Record<string, unknown>;
        include?: Record<string, unknown>;
        select?: Record<string, unknown>;
        orderBy?: Array<Record<string, 'asc' | 'desc'>>;
        skip?: number;
        take?: number;
      }) => {
        let matched = Array.from(tasks.values()).filter((item) => matchesTaskWhere(item, where));

        if (orderBy && orderBy.length > 0) {
          matched = [...matched].sort((a, b) => {
            for (const clause of orderBy) {
              const [field, dir] = Object.entries(clause)[0];
              const valA = (a as unknown as Record<string, unknown>)[field];
              const valB = (b as unknown as Record<string, unknown>)[field];
              if (valA === valB) continue;
              if (valA === null || valA === undefined) return 1;
              if (valB === null || valB === undefined) return -1;
              const cmp =
                valA instanceof Date && valB instanceof Date
                  ? valA.getTime() - valB.getTime()
                  : typeof valA === 'number' && typeof valB === 'number'
                    ? valA - valB
                    : String(valA).localeCompare(String(valB));
              if (cmp !== 0) {
                return dir === 'asc' ? cmp : -cmp;
              }
            }
            return 0;
          });
        }

        const sliced = take !== undefined ? matched.slice(skip, skip + take) : matched;
        return sliced.map((item) =>
          select ? projectSelect(item, select) : formatTaskWithRelations(item, include),
        );
      },
    ),
    count: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        Array.from(tasks.values()).filter((item) => matchesTaskWhere(item, where)).length,
    ),
    findFirst: jest.fn(
      async ({
        where,
        include,
        orderBy,
      }: {
        where: Record<string, unknown>;
        include?: Record<string, unknown>;
        orderBy?: { position: 'desc' };
      }) => {
        const matched = Array.from(tasks.values()).filter((item) => matchesTaskWhere(item, where));
        if (orderBy?.position === 'desc') {
          matched.sort((a, b) => b.position - a.position);
        }
        const first = matched[0];
        return first ? formatTaskWithRelations(first, include) : null;
      },
    ),
    findUniqueOrThrow: jest.fn(
      async ({ where, include }: { where: { id: string }; include?: Record<string, unknown> }) => {
        const found = tasks.get(where.id)!;
        return formatTaskWithRelations(found, include);
      },
    ),
    create: jest.fn(
      async ({
        data,
        include,
      }: {
        data: {
          workspaceId: string;
          sprintId: string | null;
          assigneeId: string | null;
          reporterId: string | null;
          title: string;
          description: string | null;
          status: TaskStatus;
          priority?: TaskPriority;
          category?: TaskCategory;
          tags?: string[];
          estimatedHours: number | null;
          actualHours: number | null;
          dueDate: Date | null;
          completedAt: Date | null;
          position: number;
        };
        include?: Record<string, unknown>;
      }) => {
        const now = new Date();
        const created: StoredTask = {
          id: randomUUID(),
          workspaceId: data.workspaceId,
          sprintId: data.sprintId,
          assigneeId: data.assigneeId,
          reporterId: data.reporterId,
          title: data.title,
          description: data.description,
          status: data.status,
          priority: data.priority ?? 'medium',
          category: data.category ?? 'feature',
          tags: data.tags ?? [],
          estimatedHours: data.estimatedHours,
          actualHours: data.actualHours,
          dueDate: data.dueDate,
          completedAt: data.completedAt,
          position: data.position,
          isArchived: false,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        tasks.set(created.id, created);
        return formatTaskWithRelations(created, include);
      },
    ),
    update: jest.fn(
      async ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: Partial<StoredTask>;
        include?: Record<string, unknown>;
      }) => {
        const existing = tasks.get(where.id)!;
        const updated: StoredTask = { ...existing, ...data, updatedAt: new Date() };
        tasks.set(updated.id, updated);
        return formatTaskWithRelations(updated, include);
      },
    ),
    updateMany: jest.fn(
      async ({ where, data }: { where: Record<string, unknown>; data: Partial<StoredTask> }) => {
        let count = 0;
        for (const item of tasks.values()) {
          if (matchesTaskWhere(item, where)) {
            tasks.set(item.id, { ...item, ...data, updatedAt: new Date() });
            count += 1;
          }
        }
        return { count };
      },
    ),
    aggregate: jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
      const matched = Array.from(tasks.values()).filter((item) => matchesTaskWhere(item, where));
      const estimatedHours = matched.reduce((sum, item) => sum + (item.estimatedHours ?? 0), 0);
      const actualHours = matched.reduce((sum, item) => sum + (item.actualHours ?? 0), 0);
      const hasEstimated = matched.some((item) => item.estimatedHours !== null);
      const hasActual = matched.some((item) => item.actualHours !== null);
      return {
        _count: { _all: matched.length },
        _sum: {
          estimatedHours: hasEstimated ? estimatedHours : null,
          actualHours: hasActual ? actualHours : null,
        },
      };
    }),
    groupBy: jest.fn(
      async ({ by, where }: { by: Array<keyof StoredTask>; where: Record<string, unknown> }) => {
        const matched = Array.from(tasks.values()).filter((item) => matchesTaskWhere(item, where));
        const buckets = new Map<string, Record<string, unknown>>();
        for (const item of matched) {
          const key = by.map((field) => String(item[field] ?? 'null')).join('::');
          const existingBucket = buckets.get(key);
          if (existingBucket) {
            (existingBucket._count as { _all: number })._all += 1;
            const sum = existingBucket._sum as {
              estimatedHours: number | null;
              actualHours: number | null;
            };
            if (item.estimatedHours !== null) {
              sum.estimatedHours = (sum.estimatedHours ?? 0) + item.estimatedHours;
            }
            if (item.actualHours !== null) {
              sum.actualHours = (sum.actualHours ?? 0) + item.actualHours;
            }
          } else {
            const bucket: Record<string, unknown> = {
              _count: { _all: 1 },
              _sum: {
                estimatedHours: item.estimatedHours,
                actualHours: item.actualHours,
              },
            };
            for (const field of by) {
              bucket[field] = item[field];
            }
            buckets.set(key, bucket);
          }
        }
        return Array.from(buckets.values());
      },
    ),
  };

  const subtask = {
    findFirst: jest.fn(
      async ({
        where,
        orderBy,
      }: {
        where: { id?: string; taskId: string };
        orderBy?: { position: 'desc' };
      }) => {
        const matched = Array.from(subtasks.values()).filter(
          (s) => s.taskId === where.taskId && (!where.id || s.id === where.id),
        );
        if (orderBy?.position === 'desc') matched.sort((a, b) => b.position - a.position);
        return matched[0] ?? null;
      },
    ),
    create: jest.fn(
      async ({ data }: { data: { taskId: string; title: string; position: number } }) => {
        const now = new Date();
        const created: StoredSubtask = {
          id: randomUUID(),
          taskId: data.taskId,
          title: data.title,
          isCompleted: false,
          position: data.position,
          createdAt: now,
          updatedAt: now,
        };
        subtasks.set(created.id, created);
        return created;
      },
    ),
    update: jest.fn(
      async ({ where, data }: { where: { id: string }; data: Partial<StoredSubtask> }) => {
        const existing = subtasks.get(where.id)!;
        const updated: StoredSubtask = { ...existing, ...data, updatedAt: new Date() };
        subtasks.set(updated.id, updated);
        return updated;
      },
    ),
    delete: jest.fn(async ({ where }: { where: { id: string } }) => {
      const existing = subtasks.get(where.id)!;
      subtasks.delete(where.id);
      return existing;
    }),
  };

  const taskComment = {
    findFirst: jest.fn(
      async ({
        where,
        include,
      }: {
        where: { id: string; taskId: string };
        include?: { author?: unknown };
      }) => {
        const found = comments.get(where.id);
        if (!found || found.taskId !== where.taskId) return null;
        return include?.author ? { ...found, author: toPickedUser(found.authorId) } : found;
      },
    ),
    create: jest.fn(
      async ({
        data,
        include,
      }: {
        data: { taskId: string; authorId: string | null; body: string };
        include?: { author?: unknown };
      }) => {
        const now = new Date();
        const created: StoredComment = {
          id: randomUUID(),
          taskId: data.taskId,
          authorId: data.authorId,
          body: data.body,
          createdAt: now,
          updatedAt: now,
        };
        comments.set(created.id, created);
        return include?.author ? { ...created, author: toPickedUser(created.authorId) } : created;
      },
    ),
    update: jest.fn(
      async ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: { body: string };
        include?: { author?: unknown };
      }) => {
        const existing = comments.get(where.id)!;
        const updated: StoredComment = { ...existing, ...data, updatedAt: new Date() };
        comments.set(updated.id, updated);
        return include?.author ? { ...updated, author: toPickedUser(updated.authorId) } : updated;
      },
    ),
    delete: jest.fn(async ({ where }: { where: { id: string } }) => {
      const existing = comments.get(where.id)!;
      comments.delete(where.id);
      return existing;
    }),
  };

  const taskActivity = {
    findMany: jest.fn(async ({ where }: { where: { taskId: string } }) =>
      Array.from(activities.values())
        .filter((a) => a.taskId === where.taskId)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((a) => ({ ...a, actor: toPickedUser(a.actorId) })),
    ),
    create: jest.fn(
      async ({
        data,
      }: {
        data: {
          taskId: string;
          actorId: string | null;
          action: TaskActivityAction;
          field: string | null;
          oldValue: string | null;
          newValue: string | null;
          metadata?: unknown;
        };
      }) => {
        const created: StoredActivity = {
          id: randomUUID(),
          taskId: data.taskId,
          actorId: data.actorId,
          action: data.action,
          field: data.field,
          oldValue: data.oldValue,
          newValue: data.newValue,
          metadata: data.metadata ?? null,
          createdAt: new Date(),
        };
        activities.set(created.id, created);
        return created;
      },
    ),
  };

  const txClient = {
    user,
    refreshToken,
    workspace,
    workspaceMember,
    sprint,
    task,
    subtask,
    taskComment,
    taskActivity,
  };

  return {
    $queryRaw: jest.fn(async () => [{ '?column?': 1 }]),
    onModuleInit: async () => undefined,
    onModuleDestroy: async () => undefined,
    ...txClient,
    $transaction: jest.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
    clear: () => {
      users.clear();
      refreshTokens.clear();
      workspaces.clear();
      members.clear();
      sprints.clear();
      tasks.clear();
      subtasks.clear();
      comments.clear();
      activities.clear();
    },
  };
}

describe('TasksController (/api/v1/workspaces/:workspaceId/tasks)', () => {
  let app: INestApplication;
  const prismaMock = createInMemoryPrismaMock();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(() => {
    prismaMock.clear();
    jest.clearAllMocks();
  });

  async function registerUser(email: string, name: string) {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, name, password: 'Password123' })
      .expect(201);
    return {
      id: res.body.user.id as string,
      token: res.body.tokens.accessToken as string,
    };
  }

  async function setupWorkspace() {
    const admin = await registerUser('alice@cadence.dev', 'Alice Admin');
    const member = await registerUser('bob@cadence.dev', 'Bob Member');
    const outsider = await registerUser('charlie@cadence.dev', 'Charlie Outsider');

    const wsRes = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Core Platform' })
      .expect(201);

    const workspaceId = wsRes.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ email: 'bob@cadence.dev', role: 'member' })
      .expect(201);

    return { admin, member, outsider, workspaceId };
  }

  it('enforces auth/membership and validates sprint & assignee ownership on create', async () => {
    const { admin, outsider, workspaceId } = await setupWorkspace();

    await request(app.getHttpServer()).get(`/api/v1/workspaces/${workspaceId}/tasks`).expect(401);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${randomUUID()}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ title: 'Invalid Assignee', assigneeId: outsider.id })
      .expect(400);
  });

  it('supports CRUD, multi-filters, search, sorting, archive/restore, soft-delete, subtasks, comments, activity & sprint rollover', async () => {
    const { admin, member, workspaceId } = await setupWorkspace();

    const sp1 = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Sprint 14' })
      .expect(201);
    const sp2 = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Sprint 15' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints/${sp1.body.id}/activate`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    const task1Res = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Build Kanban DnD',
        description: 'Support cross-column reordering',
        status: 'in_progress',
        priority: 'high',
        category: 'feature',
        tags: ['Frontend', 'kanban'],
        sprintId: sp1.body.id,
        assigneeId: member.id,
        estimatedHours: 8,
      })
      .expect(201);
    const task1Id = task1Res.body.id as string;

    const task2Res = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Fix login redirect bug',
        status: 'completed',
        priority: 'critical',
        category: 'bug',
        tags: ['auth'],
        sprintId: sp1.body.id,
      })
      .expect(201);
    const task2Id = task2Res.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Backlog Docs Task',
        status: 'backlog',
        priority: 'low',
        category: 'docs',
      })
      .expect(201);

    const filteredRes = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks`)
      .query({
        search: 'kanban',
        status: ['in_progress', 'todo'],
        priority: 'high',
        tag: 'frontend',
      })
      .set('Authorization', `Bearer ${member.token}`)
      .expect(200);
    expect(filteredRes.body.items).toHaveLength(1);
    expect(filteredRes.body.items[0].id).toBe(task1Id);

    const backlogRes = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks?sprintId=backlog&assigneeId=unassigned`)
      .set('Authorization', `Bearer ${member.token}`)
      .expect(200);
    expect(backlogRes.body.items).toHaveLength(1);
    expect(backlogRes.body.items[0].title).toBe('Backlog Docs Task');

    const subRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${task1Id}/subtasks`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ title: 'Add keyboard drag support' })
      .expect(201);
    const subtaskId = subRes.body.id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${task1Id}/subtasks/${subtaskId}`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ isCompleted: true })
      .expect(200);

    const commentRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${task1Id}/comments`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ body: 'Please test mobile drag interactions.' })
      .expect(201);
    const commentId = commentRes.body.id as string;

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${task1Id}/comments/${commentId}`)
      .set('Authorization', `Bearer ${member.token}`)
      .send({ body: 'Not allowed' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${task1Id}/comments/${commentId}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ body: 'Updated mobile QA note.' })
      .expect(200);

    const detailRes = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks/${task1Id}`)
      .set('Authorization', `Bearer ${member.token}`)
      .expect(200);
    expect(detailRes.body.subtasks).toHaveLength(1);
    expect(detailRes.body.subtasks[0].isCompleted).toBe(true);
    expect(detailRes.body.comments[0].body).toBe('Updated mobile QA note.');
    expect(detailRes.body.activities.length).toBeGreaterThanOrEqual(4);

    // Completing Sprint 14 rolls over unfinished task1Id into Sprint 15, leaving completed task2Id in Sprint 14
    const completeSprintRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints/${sp1.body.id}/complete`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ targetSprintId: sp2.body.id })
      .expect(200);
    expect(completeSprintRes.body.rolledOverTaskCount).toBe(1);

    const rolledTaskDetail = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks/${task1Id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(rolledTaskDetail.body.sprintId).toBe(sp2.body.id);

    // Archive, exclude from default list, include when includeArchived=true, restore, and soft-delete
    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${task2Id}/archive`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    const withoutArchived = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(withoutArchived.body.items.some((t: { id: string }) => t.id === task2Id)).toBe(false);

    const withArchived = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks?includeArchived=true`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(withArchived.body.items.some((t: { id: string }) => t.id === task2Id)).toBe(true);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks/${task2Id}/restore`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/workspaces/${workspaceId}/tasks/${task2Id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks/${task2Id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(404);
  });

  it('moves and reorders Kanban tasks atomically across columns and validates inputs', async () => {
    const admin = await registerUser('kanban-admin@cadence.dev', 'Kanban Admin');

    const wsRes = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Kanban Flow' })
      .expect(201);
    const workspaceId = wsRes.body.id as string;

    const otherWsRes = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Other Workspace' })
      .expect(201);
    const foreignSprintRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${otherWsRes.body.id}/sprints`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Foreign Sprint' })
      .expect(201);

    const sprintRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Sprint 16' })
      .expect(201);

    const createTodo = async (title: string) => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/workspaces/${workspaceId}/tasks`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ title, status: 'todo' })
        .expect(201);
      return res.body.id as string;
    };

    const t1 = await createTodo('Card 1');
    const t2 = await createTodo('Card 2');
    const t3 = await createTodo('Card 3');

    // Intra-column reorder: move Card 3 from index 2 -> 0
    const reorderRes = await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${t3}/move`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'todo', position: 0 })
      .expect(200);

    expect(reorderRes.body.task.id).toBe(t3);
    expect(reorderRes.body.task.position).toBe(0);
    expect(reorderRes.body.columnTasks).toEqual([
      { id: t3, status: 'todo', position: 0 },
      { id: t1, status: 'todo', position: 1 },
      { id: t2, status: 'todo', position: 2 },
    ]);

    // Cross-column move: move Card 1 -> completed at position 0 with sprint assignment
    const moveRes = await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${t1}/move`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'completed', position: 0, sprintId: sprintRes.body.id })
      .expect(200);

    expect(moveRes.body.task.status).toBe('completed');
    expect(moveRes.body.task.completedAt).not.toBeNull();
    expect(moveRes.body.task.sprintId).toBe(sprintRes.body.id);
    expect(moveRes.body.columnTasks).toEqual([{ id: t1, status: 'completed', position: 0 }]);

    // Verify source column (`todo`) compacted to 0, 1
    const todoList = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks?status=todo&sortBy=position&sortOrder=asc`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(
      todoList.body.items.map((item: { id: string; position: number }) => [item.id, item.position]),
    ).toEqual([
      [t3, 0],
      [t2, 1],
    ]);

    // Move back out of completed -> in_progress clears completedAt
    const reopenRes = await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${t1}/move`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'in_progress', position: 5 })
      .expect(200);
    expect(reopenRes.body.task.completedAt).toBeNull();
    expect(reopenRes.body.task.position).toBe(0);

    // Validation errors: negative position, invalid status, foreign sprintId, unknown taskId
    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${t1}/move`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'todo', position: -1 })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${t1}/move`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'unknown', position: 0 })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/${t1}/move`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'todo', position: 0, sprintId: foreignSprintRes.body.id })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/tasks/99999999-9999-4999-8999-999999999999/move`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'todo', position: 0 })
      .expect(404);
  });

  it('computes workspace and sprint analytics KPIs, breakdowns, velocity, and burndown', async () => {
    const admin = await registerUser('analytics-admin@cadence.dev', 'Analytics Admin');

    const wsRes = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Analytics Hub' })
      .expect(201);
    const workspaceId = wsRes.body.id as string;

    const start = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const end = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const sprintRes = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Sprint 21', startDate: start, endDate: end })
      .expect(201);
    const sprintId = sprintRes.body.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/sprints/${sprintId}/activate`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Completed API task',
        status: 'completed',
        priority: 'high',
        category: 'feature',
        sprintId,
        estimatedHours: 8,
        actualHours: 6.5,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Overdue active task',
        status: 'in_progress',
        priority: 'critical',
        category: 'bug',
        sprintId,
        estimatedHours: 5,
        actualHours: 2,
        dueDate: new Date(Date.now() - 86_400_000).toISOString(),
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/tasks`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Backlog docs task',
        status: 'backlog',
        priority: 'low',
        category: 'docs',
        estimatedHours: 3,
      })
      .expect(201);

    const analyticsRes = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks/analytics`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    expect(analyticsRes.body.kpis).toEqual({
      totalTasks: 3,
      completedTasks: 1,
      inProgressTasks: 1,
      overdueTasks: 1,
      completionRate: 33.3,
      totalEstimatedHours: 16,
      totalActualHours: 8.5,
      completedEstimatedHours: 8,
      completedActualHours: 6.5,
    });
    expect(analyticsRes.body.byStatus).toHaveLength(6);
    expect(analyticsRes.body.byPriority).toHaveLength(4);
    expect(analyticsRes.body.byCategory).toHaveLength(5);
    expect(analyticsRes.body.sprintVelocity).toEqual([
      expect.objectContaining({
        sprintId,
        name: 'Sprint 21',
        totalTasks: 2,
        completedTasks: 1,
        estimatedHours: 13,
        actualHours: 8.5,
      }),
    ]);
    expect(analyticsRes.body.burndown?.sprintId).toBe(sprintId);
    expect(analyticsRes.body.burndown?.points).toHaveLength(5);
    expect(analyticsRes.body.burndown?.points[0].idealRemainingTasks).toBe(2);
    expect(analyticsRes.body.burndown?.points[4].actualRemainingTasks).toBeNull();

    const backlogAnalytics = await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks/analytics?sprintId=backlog`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(backlogAnalytics.body.kpis.totalTasks).toBe(1);
    expect(backlogAnalytics.body.burndown).toBeNull();

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}/tasks/analytics?sprintId=invalid`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(400);

    await request(app.getHttpServer())
      .get(
        `/api/v1/workspaces/${workspaceId}/tasks/analytics?sprintId=99999999-9999-4999-8999-999999999999`,
      )
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(400);
  });
});
