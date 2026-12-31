import type { WorkspaceSummary } from '@cadence/shared-types';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  CalendarRange,
  ChevronRight,
  KanbanSquare,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { authApi } from '../../lib/auth-api';
import { workspaceApi } from '../../lib/workspace-api';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { AuthErrorBanner } from '../auth/AuthErrorBanner';
import { CadenceLogo } from '../ui/CadenceLogo';
import { ThemeToggleButton } from '../ui/ThemeToggleButton';
import { UserAvatar } from '../ui/UserAvatar';
import { CreateWorkspaceModal } from '../workspaces/CreateWorkspaceModal';
import { WorkspaceSwitcher } from '../workspaces/WorkspaceSwitcher';
import { HealthStatusBadge } from './HealthStatusBadge';
import type { AppShellOutletContext } from './app-shell.context';

interface NavItem {
  to: string;
  label: string;
  icon: typeof KanbanSquare;
  end?: boolean;
}

const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Tasks & Board', icon: KanbanSquare, end: true },
  { to: '/sprints', label: 'Sprints', icon: CalendarRange },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings/workspace', label: 'Workspace Settings', icon: Settings },
];

function getRouteLabel(pathname: string): string {
  if (pathname.startsWith('/settings/profile')) return 'Profile Settings';
  if (pathname.startsWith('/settings/workspace')) return 'Workspace Settings';
  if (pathname.startsWith('/sprints')) return 'Sprints';
  if (pathname.startsWith('/analytics')) return 'Analytics';
  return 'Tasks & Board';
}

export function AppShell() {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const sidebarCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const activeWorkspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);
  const setActiveWorkspaceId = useWorkspaceStore((state) => state.setActiveWorkspaceId);

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const workspacesQuery = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => workspaceApi.listWorkspaces(),
  });

  const workspaces: WorkspaceSummary[] = workspacesQuery.data ?? [];
  const activeWorkspace =
    workspaces.find((workspace) => workspace.id === activeWorkspaceId) ?? workspaces[0] ?? null;

  useEffect(() => {
    if (!workspacesQuery.data) {
      return;
    }

    if (workspacesQuery.data.length === 0) {
      if (activeWorkspaceId !== null) {
        setActiveWorkspaceId(null);
      }
      return;
    }

    const exists = workspacesQuery.data.some((ws) => ws.id === activeWorkspaceId);
    if (!exists) {
      setActiveWorkspaceId(workspacesQuery.data[0].id);
    }
  }, [workspacesQuery.data, activeWorkspaceId, setActiveWorkspaceId]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileDrawerOpen]);

  const currentRouteLabel = getRouteLabel(location.pathname);
  const isProfileRoute = location.pathname.startsWith('/settings/profile');

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col">
      <div
        className={`flex h-14 items-center border-b border-slate-200 dark:border-slate-800 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <Link
          to="/"
          onClick={() => isMobile && setMobileDrawerOpen(false)}
          className="flex items-center gap-2.5 font-semibold tracking-tight text-slate-900 dark:text-slate-100"
        >
          <CadenceLogo size="md" />
          {!collapsed ? <span className="text-base">Cadence</span> : null}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : !collapsed ? (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Collapse sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {collapsed && !isMobile ? (
        <div className="flex justify-center pt-3">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Expand sidebar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="p-3">
        <WorkspaceSwitcher
          workspaces={workspaces}
          activeWorkspace={activeWorkspace}
          collapsed={collapsed}
          isLoading={workspacesQuery.isPending && !workspacesQuery.data}
          onSelectWorkspace={(id) => {
            setActiveWorkspaceId(id);
            if (isMobile) setMobileDrawerOpen(false);
          }}
          onCreateWorkspace={() => {
            if (isMobile) setMobileDrawerOpen(false);
            setCreateModalOpen(true);
          }}
        />
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-1 px-3 py-2">
        {PRIMARY_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => isMobile && setMobileDrawerOpen(false)}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center rounded-lg py-2 text-sm transition-colors ${
                  collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                } ${
                  isActive
                    ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <Link
          to="/settings/profile"
          onClick={() => isMobile && setMobileDrawerOpen(false)}
          title={collapsed ? 'Profile Settings' : undefined}
          className={`flex items-center rounded-lg p-1.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 ${
            collapsed ? 'justify-center' : 'gap-2.5'
          }`}
        >
          <UserAvatar
            name={user?.name ?? user?.email ?? 'User'}
            avatarUrl={user?.avatarUrl}
            size="sm"
          />
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {user?.name ?? 'Account'}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user?.email}
              </p>
            </div>
          ) : null}
        </Link>
      </div>
    </div>
  );

  const outletContext: AppShellOutletContext = {
    activeWorkspace,
    workspaces,
    openCreateWorkspaceModal: () => setCreateModalOpen(true),
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <aside
        aria-label="Sidebar"
        className={`hidden shrink-0 border-r border-slate-200 bg-white transition-[width] duration-200 md:flex md:flex-col dark:border-slate-800 dark:bg-slate-900 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {mobileDrawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setMobileDrawerOpen(false);
            }
          }}
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside
            aria-label="Mobile navigation"
            className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 md:hidden dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              {activeWorkspace ? (
                <>
                  <span className="hidden truncate text-slate-500 sm:inline dark:text-slate-400">
                    {activeWorkspace.name}
                  </span>
                  <ChevronRight
                    className="hidden h-4 w-4 shrink-0 text-slate-400 sm:inline"
                    aria-hidden="true"
                  />
                </>
              ) : null}
              <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                {currentRouteLabel}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <HealthStatusBadge />
            <ThemeToggleButton />
            <Link
              to="/settings/profile"
              aria-label="Profile Settings"
              className="hidden rounded-full transition-opacity hover:opacity-85 sm:inline-flex"
            >
              <UserAvatar
                name={user?.name ?? user?.email ?? 'User'}
                avatarUrl={user?.avatarUrl}
                size="sm"
              />
            </Link>
            <button
              type="button"
              onClick={() => void authApi.logout()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-20 sm:p-6">
          {isProfileRoute ? (
            <Outlet context={outletContext} />
          ) : workspacesQuery.isPending && !workspacesQuery.data ? (
            <div
              aria-label="Loading workspace"
              className="mx-auto mt-8 max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="h-6 w-48 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-3 h-4 w-72 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
              <div className="mt-6 h-10 w-40 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
            </div>
          ) : workspacesQuery.isError ? (
            <div className="mx-auto mt-8 max-w-lg space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <AuthErrorBanner
                message={
                  workspacesQuery.error instanceof Error
                    ? workspacesQuery.error.message
                    : 'Unable to load workspaces.'
                }
              />
              <button
                type="button"
                onClick={() => void workspacesQuery.refetch()}
                className="inline-flex h-9 items-center rounded-lg bg-indigo-600 px-3.5 text-sm font-medium text-white hover:bg-indigo-700"
              >
                Retry
              </button>
            </div>
          ) : workspaces.length === 0 ? (
            <section className="mx-auto mt-10 max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <CadenceLogo size="md" />
              </div>
              <h1 className="mt-4 text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Create your first workspace
              </h1>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                Workspaces organize your engineering sprints, tasks, and team members.
              </p>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-indigo-700 dark:hover:bg-indigo-500"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create workspace</span>
              </button>
            </section>
          ) : (
            <Outlet context={outletContext} />
          )}
        </main>
      </div>

      <CreateWorkspaceModal open={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </div>
  );
}
