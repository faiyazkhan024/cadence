import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute';
import { AppShell } from './components/layout/AppShell';
import { bootstrapAuthSession } from './lib/auth-api';
import { queryClient } from './lib/query-client';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ProfileSettingsPage } from './pages/settings/ProfileSettingsPage';
import { WorkspaceOverviewPage } from './pages/workspace/WorkspaceOverviewPage';
import { WorkspaceSectionPlaceholder } from './pages/workspace/WorkspaceSectionPlaceholder';
import { useUiStore } from './stores/ui.store';

export function App() {
  const theme = useUiStore((state) => state.theme);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    void bootstrapAuthSession();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<WorkspaceOverviewPage />} />
              <Route
                path="/sprints"
                element={
                  <WorkspaceSectionPlaceholder
                    title="Sprints"
                    description="Sprint cycles and rollover workflows will be implemented in the Sprints feature."
                  />
                }
              />
              <Route
                path="/analytics"
                element={
                  <WorkspaceSectionPlaceholder
                    title="Analytics"
                    description="Sprint velocity, burndown, and KPI breakdowns will be implemented in the Analytics feature."
                  />
                }
              />
              <Route
                path="/settings/workspace"
                element={
                  <WorkspaceSectionPlaceholder
                    title="Workspace Settings"
                    description="Workspace details, member invitations, and role controls will be implemented in Step 23."
                  />
                }
              />
              <Route path="/settings/profile" element={<ProfileSettingsPage embedded />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
