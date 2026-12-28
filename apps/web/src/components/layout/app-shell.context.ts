import type { WorkspaceSummary } from '@cadence/shared-types';
import { useOutletContext } from 'react-router';

export interface AppShellOutletContext {
  activeWorkspace: WorkspaceSummary | null;
  workspaces: WorkspaceSummary[];
  openCreateWorkspaceModal: () => void;
}

export function useAppShellContext(): AppShellOutletContext {
  return useOutletContext<AppShellOutletContext>();
}
