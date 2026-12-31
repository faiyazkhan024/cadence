import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute';
import { AppShell } from './components/layout/AppShell';
import { ToastViewport } from './components/ui/ToastViewport';
import { bootstrapAuthSession } from './lib/auth-api';
import { queryClient } from './lib/query-client';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ProfileSettingsPage } from './pages/settings/ProfileSettingsPage';
import { SprintsPage } from './pages/workspace/SprintsPage';
import { WorkspaceAnalyticsPage } from './pages/workspace/WorkspaceAnalyticsPage';
import { WorkspaceSettingsPage } from './pages/workspace/WorkspaceSettingsPage';
import { WorkspaceTasksPage } from './pages/workspace/WorkspaceTasksPage';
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
              <Route path="/" element={<WorkspaceTasksPage />} />
              <Route path="/sprints" element={<SprintsPage />} />
              <Route path="/analytics" element={<WorkspaceAnalyticsPage />} />
              <Route path="/settings/workspace" element={<WorkspaceSettingsPage />} />
              <Route path="/settings/profile" element={<ProfileSettingsPage embedded />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
      <ToastViewport />
    </QueryClientProvider>
  );
}

export default App;
