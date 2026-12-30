import type { WorkspaceSummary } from '@cadence/shared-types';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface WorkspaceSwitcherProps {
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  collapsed?: boolean;
  isLoading?: boolean;
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateWorkspace: () => void;
}

function getWorkspaceInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'WS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function WorkspaceSwitcher({
  workspaces,
  activeWorkspace,
  collapsed = false,
  isLoading = false,
  onSelectWorkspace,
  onCreateWorkspace,
}: WorkspaceSwitcherProps) {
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

  if (isLoading) {
    return (
      <div
        aria-label="Loading workspaces"
        className="h-10 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800"
      />
    );
  }

  const activeInitials = activeWorkspace ? getWorkspaceInitials(activeWorkspace.name) : '+';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={
          activeWorkspace ? `Switch workspace (${activeWorkspace.name})` : 'Create workspace'
        }
        title={collapsed ? (activeWorkspace?.name ?? 'Workspaces') : undefined}
        className={`flex h-10 w-full items-center rounded-lg border border-slate-200 bg-white text-left text-sm transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800/80 ${
          collapsed ? 'justify-center px-1.5' : 'justify-between gap-2 px-2.5'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-[11px] font-semibold text-white">
            {activeInitials}
          </span>
          {!collapsed ? (
            <span className="truncate font-medium text-slate-900 dark:text-slate-100">
              {activeWorkspace ? activeWorkspace.name : 'No workspace'}
            </span>
          ) : null}
        </span>

        {!collapsed ? (
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        ) : null}
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label="Workspaces"
          className={`absolute left-0 z-50 mt-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-800 dark:bg-slate-900 ${
            collapsed ? 'w-60' : 'w-full min-w-56'
          }`}
        >
          {workspaces.length > 0 ? (
            <div className="max-h-60 space-y-0.5 overflow-y-auto">
              {workspaces.map((ws) => {
                const isSelected = ws.id === activeWorkspace?.id;
                return (
                  <button
                    key={ws.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectWorkspace(ws.id);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/70 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium">{ws.name}</span>
                      <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium capitalize text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {ws.role}
                      </span>
                    </span>
                    {isSelected ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="px-2.5 py-2 text-xs text-slate-500 dark:text-slate-400">
              No workspaces yet.
            </p>
          )}

          <div className="mt-1.5 border-t border-slate-100 pt-1.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateWorkspace();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Create workspace</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
