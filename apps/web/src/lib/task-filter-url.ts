import {
  isTaskCategory,
  isTaskPriority,
  isTaskSortField,
  isTaskStatus,
  TASK_QUERY_DEFAULTS,
  type ListTasksQuery,
  type SortOrder,
  type TaskCategory,
  type TaskPriority,
  type TaskSortField,
  type TaskStatus,
} from '@cadence/shared-types';

export type WorkspaceTasksViewMode = 'table' | 'board';

export interface WorkspaceTasksUrlState {
  view: WorkspaceTasksViewMode;
  search: string;
  status: TaskStatus[];
  priority: TaskPriority[];
  category: TaskCategory[];
  sprintId: string;
  assigneeId: string;
  tag: string;
  includeArchived: boolean;
  sortBy: TaskSortField;
  sortOrder: SortOrder;
  page: number;
  limit: number;
}

function parseEnumList<T extends string>(
  raw: string | null,
  guard: (value: unknown) => value is T,
): T[] {
  if (!raw) return [];
  const unique = new Set<T>();
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (guard(trimmed)) {
      unique.add(trimmed);
    }
  }
  return Array.from(unique);
}

export function parseTaskStateFromSearchParams(params: URLSearchParams): WorkspaceTasksUrlState {
  const rawView = params.get('view');
  const view: WorkspaceTasksViewMode = rawView === 'board' ? 'board' : 'table';

  const rawPage = Number(params.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : TASK_QUERY_DEFAULTS.page;

  const rawLimit = Number(params.get('limit'));
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= TASK_QUERY_DEFAULTS.maxLimit
      ? rawLimit
      : TASK_QUERY_DEFAULTS.limit;

  const rawSortBy = params.get('sortBy');
  const sortBy: TaskSortField = isTaskSortField(rawSortBy) ? rawSortBy : TASK_QUERY_DEFAULTS.sortBy;

  const rawSortOrder = params.get('sortOrder');
  const sortOrder: SortOrder =
    rawSortOrder === 'asc' || rawSortOrder === 'desc'
      ? rawSortOrder
      : TASK_QUERY_DEFAULTS.sortOrder;

  return {
    view,
    search: params.get('q') ?? '',
    status: parseEnumList(params.get('status'), isTaskStatus),
    priority: parseEnumList(params.get('priority'), isTaskPriority),
    category: parseEnumList(params.get('category'), isTaskCategory),
    sprintId: params.get('sprintId') ?? '',
    assigneeId: params.get('assigneeId') ?? '',
    tag: params.get('tag') ?? '',
    includeArchived: params.get('archived') === '1' || params.get('archived') === 'true',
    sortBy,
    sortOrder,
    page,
    limit,
  };
}

export function buildSearchParamsFromTaskState(state: WorkspaceTasksUrlState): URLSearchParams {
  const next = new URLSearchParams();

  if (state.view !== 'table') next.set('view', state.view);
  if (state.search.trim()) next.set('q', state.search.trim());
  if (state.status.length > 0) next.set('status', state.status.join(','));
  if (state.priority.length > 0) next.set('priority', state.priority.join(','));
  if (state.category.length > 0) next.set('category', state.category.join(','));
  if (state.sprintId) next.set('sprintId', state.sprintId);
  if (state.assigneeId) next.set('assigneeId', state.assigneeId);
  if (state.tag.trim()) next.set('tag', state.tag.trim().toLowerCase());
  if (state.includeArchived) next.set('archived', '1');
  if (state.sortBy !== TASK_QUERY_DEFAULTS.sortBy) next.set('sortBy', state.sortBy);
  if (state.sortOrder !== TASK_QUERY_DEFAULTS.sortOrder) next.set('sortOrder', state.sortOrder);
  if (state.page !== TASK_QUERY_DEFAULTS.page) next.set('page', String(state.page));
  if (state.limit !== TASK_QUERY_DEFAULTS.limit) next.set('limit', String(state.limit));

  return next;
}

export function toListTasksQuery(state: WorkspaceTasksUrlState): ListTasksQuery {
  const isBoard = state.view === 'board';

  return {
    page: isBoard ? 1 : state.page,
    limit: isBoard ? TASK_QUERY_DEFAULTS.maxLimit : state.limit,
    search: state.search.trim() || undefined,
    status: !isBoard && state.status.length > 0 ? state.status : undefined,
    priority: state.priority.length > 0 ? state.priority : undefined,
    category: state.category.length > 0 ? state.category : undefined,
    sprintId: state.sprintId || undefined,
    assigneeId: state.assigneeId || undefined,
    tag: state.tag.trim().toLowerCase() || undefined,
    includeArchived: state.includeArchived,
    sortBy: isBoard ? 'position' : state.sortBy,
    sortOrder: isBoard ? 'asc' : state.sortOrder,
  };
}

export function hasActiveTaskFilters(state: WorkspaceTasksUrlState): boolean {
  return Boolean(
    state.search.trim() ||
    (state.view !== 'board' && state.status.length > 0) ||
    state.priority.length > 0 ||
    state.category.length > 0 ||
    state.sprintId ||
    state.assigneeId ||
    state.tag.trim() ||
    state.includeArchived,
  );
}
