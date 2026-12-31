import {
  TASK_CATEGORIES,
  TASK_FILTER_TOKENS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type SprintSummary,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
  type WorkspaceMemberProfile,
} from '@cadence/shared-types';
import { ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { hasActiveTaskFilters, type WorkspaceTasksUrlState } from '../../lib/task-filter-url';
import {
  TASK_CATEGORY_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from '../../lib/task-schemas';

interface MultiSelectPopoverProps<T extends string> {
  label: string;
  options: readonly T[];
  selected: readonly T[];
  labels: Record<T, string>;
  onChange: (next: T[]) => void;
}

function MultiSelectPopover<T extends string>({
  label,
  options,
  selected,
  labels,
  onChange,
}: MultiSelectPopoverProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open]);

  const toggleValue = (value: T) => {
    if (selected.includes(value)) {
      onChange(selected.filter((item) => item !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const hasSelection = selected.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
          hasSelection
            ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
        }`}
      >
        <span>
          {hasSelection
            ? `${label} (${selected.map((item) => labels[item]).join(', ')})`
            : `${label} (All)`}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={`${label} options`}
          className="absolute left-0 z-40 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900"
        >
          {options.map((option) => {
            const checked = selected.includes(option);
            return (
              <label
                key={option}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleValue(option)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700"
                />
                <span>{labels[option]}</span>
              </label>
            );
          })}
          {hasSelection ? (
            <button
              type="button"
              onClick={() => onChange([])}
              className="mt-1 w-full rounded-lg border-t border-slate-100 px-2.5 pt-1.5 text-left text-[11px] font-medium text-indigo-600 hover:text-indigo-700 dark:border-slate-800 dark:text-indigo-400"
            >
              Reset {label.toLowerCase()}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export interface TaskFilterBarProps {
  state: WorkspaceTasksUrlState;
  sprints: SprintSummary[];
  members: WorkspaceMemberProfile[];
  onPatchState: (patch: Partial<WorkspaceTasksUrlState>, resetPage?: boolean) => void;
  onClearFilters: () => void;
}

export function TaskFilterBar({
  state,
  sprints,
  members,
  onPatchState,
  onClearFilters,
}: TaskFilterBarProps) {
  const [searchInput, setSearchInput] = useState(state.search);
  const [prevUrlSearch, setPrevUrlSearch] = useState(state.search);
  const [tagInput, setTagInput] = useState(state.tag);
  const [prevUrlTag, setPrevUrlTag] = useState(state.tag);

  if (prevUrlSearch !== state.search) {
    setPrevUrlSearch(state.search);
    setSearchInput(state.search);
  }

  if (prevUrlTag !== state.tag) {
    setPrevUrlTag(state.tag);
    setTagInput(state.tag);
  }

  useEffect(() => {
    if (searchInput === state.search) return;
    const handle = window.setTimeout(() => {
      onPatchState({ search: searchInput }, true);
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput, state.search, onPatchState]);

  useEffect(() => {
    if (tagInput === state.tag) return;
    const handle = window.setTimeout(() => {
      onPatchState({ tag: tagInput.trim().toLowerCase() }, true);
    }, 300);
    return () => window.clearTimeout(handle);
  }, [tagInput, state.tag, onPatchState]);

  const anyFilterActive = hasActiveTaskFilters(state);

  return (
    <section
      aria-label="Task filters"
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search tasks"
          value={searchInput}
          placeholder="Search tasks by title, description, or tag…"
          onChange={(event) => setSearchInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              onPatchState({ search: searchInput }, true);
            }
          }}
          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/50 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        {searchInput ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setSearchInput('');
              onPatchState({ search: '' }, true);
            }}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {state.view !== 'board' ? (
          <MultiSelectPopover<TaskStatus>
            label="Status"
            options={TASK_STATUSES}
            selected={state.status}
            labels={TASK_STATUS_LABELS}
            onChange={(next) => onPatchState({ status: next }, true)}
          />
        ) : null}

        <MultiSelectPopover<TaskPriority>
          label="Priority"
          options={TASK_PRIORITIES}
          selected={state.priority}
          labels={TASK_PRIORITY_LABELS}
          onChange={(next) => onPatchState({ priority: next }, true)}
        />

        <MultiSelectPopover<TaskCategory>
          label="Category"
          options={TASK_CATEGORIES}
          selected={state.category}
          labels={TASK_CATEGORY_LABELS}
          onChange={(next) => onPatchState({ category: next }, true)}
        />

        <select
          aria-label="Filter by sprint"
          value={state.sprintId}
          onChange={(event) => onPatchState({ sprintId: event.target.value }, true)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
        >
          <option value="">Sprint (All)</option>
          <option value={TASK_FILTER_TOKENS.BACKLOG_SPRINT}>Backlog (No sprint)</option>
          {sprints.map((sprint) => (
            <option key={sprint.id} value={sprint.id}>
              {sprint.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by assignee"
          value={state.assigneeId}
          onChange={(event) => onPatchState({ assigneeId: event.target.value }, true)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
        >
          <option value="">Assignee (All)</option>
          <option value={TASK_FILTER_TOKENS.UNASSIGNED_USER}>Unassigned</option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.user.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          aria-label="Filter by tag"
          value={tagInput}
          placeholder="Tag…"
          onChange={(event) => setTagInput(event.target.value)}
          className="h-9 w-28 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
        />

        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
          <input
            type="checkbox"
            checked={state.includeArchived}
            onChange={(event) => onPatchState({ includeArchived: event.target.checked }, true)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700"
          />
          <span>Show archived</span>
        </label>

        {anyFilterActive ? (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setTagInput('');
              onClearFilters();
            }}
            className="ml-auto text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            Clear filters
          </button>
        ) : null}
      </div>
    </section>
  );
}
