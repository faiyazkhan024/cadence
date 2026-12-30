import type {
  Subtask as SharedSubtask,
  TaskActivity as SharedTaskActivity,
  TaskComment as SharedTaskComment,
  TaskDetail,
  TaskSummary,
  UserSummary,
} from '@cadence/shared-types';
import type {
  Prisma,
  Sprint,
  Subtask,
  Task,
  TaskActivity,
  TaskComment,
  User,
} from '@prisma/client';

export const USER_SUMMARY_SELECT = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
} as const;

export const SPRINT_SUMMARY_SELECT = {
  id: true,
  name: true,
  status: true,
} as const;

export const TASK_SUMMARY_INCLUDE = {
  assignee: { select: USER_SUMMARY_SELECT },
  reporter: { select: USER_SUMMARY_SELECT },
  sprint: { select: SPRINT_SUMMARY_SELECT },
  subtasks: {
    select: { isCompleted: true },
  },
  _count: {
    select: { comments: true },
  },
} satisfies Prisma.TaskInclude;

export const TASK_DETAIL_INCLUDE = {
  assignee: { select: USER_SUMMARY_SELECT },
  reporter: { select: USER_SUMMARY_SELECT },
  sprint: { select: SPRINT_SUMMARY_SELECT },
  subtasks: {
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  },
  comments: {
    include: {
      author: { select: USER_SUMMARY_SELECT },
    },
    orderBy: [{ createdAt: 'asc' }],
  },
  activities: {
    include: {
      actor: { select: USER_SUMMARY_SELECT },
    },
    orderBy: [{ createdAt: 'desc' }],
  },
} satisfies Prisma.TaskInclude;

type PickedUser = Pick<User, 'id' | 'email' | 'name' | 'avatarUrl'>;
type PickedSprint = Pick<Sprint, 'id' | 'name' | 'status'>;

export type TaskSummaryRecord = Task & {
  assignee: PickedUser | null;
  reporter: PickedUser | null;
  sprint: PickedSprint | null;
  subtasks: Array<{ isCompleted: boolean }>;
  _count: { comments: number };
};

export type TaskCommentWithAuthor = TaskComment & {
  author: PickedUser | null;
};

export type TaskActivityWithActor = TaskActivity & {
  actor: PickedUser | null;
};

export type TaskDetailRecord = Task & {
  assignee: PickedUser | null;
  reporter: PickedUser | null;
  sprint: PickedSprint | null;
  subtasks: Subtask[];
  comments: TaskCommentWithAuthor[];
  activities: TaskActivityWithActor[];
};

function toUserSummary(user: PickedUser | null): UserSummary | null {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
  };
}

export function toSubtask(subtask: Subtask): SharedSubtask {
  return {
    id: subtask.id,
    taskId: subtask.taskId,
    title: subtask.title,
    isCompleted: subtask.isCompleted,
    position: subtask.position,
    createdAt: subtask.createdAt.toISOString(),
    updatedAt: subtask.updatedAt.toISOString(),
  };
}

export function toTaskComment(comment: TaskCommentWithAuthor): SharedTaskComment {
  return {
    id: comment.id,
    taskId: comment.taskId,
    authorId: comment.authorId,
    author: toUserSummary(comment.author),
    body: comment.body,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

export function toTaskActivity(activity: TaskActivityWithActor): SharedTaskActivity {
  return {
    id: activity.id,
    taskId: activity.taskId,
    actorId: activity.actorId,
    actor: toUserSummary(activity.actor),
    action: activity.action,
    field: activity.field,
    oldValue: activity.oldValue,
    newValue: activity.newValue,
    metadata:
      activity.metadata &&
      typeof activity.metadata === 'object' &&
      !Array.isArray(activity.metadata)
        ? (activity.metadata as Record<string, unknown>)
        : null,
    createdAt: activity.createdAt.toISOString(),
  };
}

export function toTaskSummary(task: TaskSummaryRecord): TaskSummary {
  const subtaskCount = task.subtasks.length;
  const completedSubtaskCount = task.subtasks.filter((s) => s.isCompleted).length;

  return {
    id: task.id,
    workspaceId: task.workspaceId,
    sprintId: task.sprintId,
    assigneeId: task.assigneeId,
    reporterId: task.reporterId,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    category: task.category,
    tags: task.tags,
    estimatedHours: task.estimatedHours,
    actualHours: task.actualHours,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    position: task.position,
    isArchived: task.isArchived,
    deletedAt: task.deletedAt ? task.deletedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    assignee: toUserSummary(task.assignee),
    reporter: toUserSummary(task.reporter),
    sprint: task.sprint
      ? {
          id: task.sprint.id,
          name: task.sprint.name,
          status: task.sprint.status,
        }
      : null,
    subtaskCount,
    completedSubtaskCount,
    commentCount: task._count.comments,
  };
}

export function toTaskDetail(task: TaskDetailRecord): TaskDetail {
  const subtasks = task.subtasks.map(toSubtask);
  const comments = task.comments.map(toTaskComment);
  const activities = task.activities.map(toTaskActivity);

  return {
    id: task.id,
    workspaceId: task.workspaceId,
    sprintId: task.sprintId,
    assigneeId: task.assigneeId,
    reporterId: task.reporterId,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    category: task.category,
    tags: task.tags,
    estimatedHours: task.estimatedHours,
    actualHours: task.actualHours,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    position: task.position,
    isArchived: task.isArchived,
    deletedAt: task.deletedAt ? task.deletedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    assignee: toUserSummary(task.assignee),
    reporter: toUserSummary(task.reporter),
    sprint: task.sprint
      ? {
          id: task.sprint.id,
          name: task.sprint.name,
          status: task.sprint.status,
        }
      : null,
    subtaskCount: subtasks.length,
    completedSubtaskCount: subtasks.filter((s) => s.isCompleted).length,
    commentCount: comments.length,
    subtasks,
    comments,
    activities,
  };
}
