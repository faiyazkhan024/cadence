import { CalendarRange, KanbanSquare, Users } from 'lucide-react';
import { Link } from 'react-router';
import { useAppShellContext } from '../../components/layout/app-shell.context';
import { CadenceLogo } from '../../components/ui/CadenceLogo';

export function WorkspaceOverviewPage() {
  const { activeWorkspace } = useAppShellContext();

  if (!activeWorkspace) {
    return null;
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-10">
      <section className="w-full rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60">
          <CadenceLogo size="md" />
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {activeWorkspace.name}
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          {activeWorkspace.description ??
            `Manage tasks, engineering sprints, and collaborative boards for ${activeWorkspace.name}.`}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono dark:border-slate-700 dark:bg-slate-800">
            /{activeWorkspace.slug}
          </span>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 capitalize dark:border-slate-700 dark:bg-slate-800">
            Role: {activeWorkspace.role}
          </span>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 dark:border-slate-700 dark:bg-slate-800">
            {activeWorkspace.memberCount} {activeWorkspace.memberCount === 1 ? 'member' : 'members'}
          </span>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to="/sprints"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 dark:hover:bg-indigo-500"
          >
            <CalendarRange className="h-4 w-4" aria-hidden="true" />
            <span>Manage Sprints</span>
          </Link>
          <Link
            to="/settings/workspace"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Workspace &amp; Members</span>
          </Link>
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
          <KanbanSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Task table &amp; 6-column Kanban board views arrive in upcoming steps.</span>
        </p>
      </section>
    </div>
  );
}
