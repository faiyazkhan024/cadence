import { QueryClientProvider } from '@tanstack/react-query';
import { Layers, LogOut, Settings } from 'lucide-react';
import { useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute';
import { env } from './config/env';
import { authApi, bootstrapAuthSession } from './lib/auth-api';
import { queryClient } from './lib/query-client';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ProfileSettingsPage } from './pages/settings/ProfileSettingsPage';
import { useAuthStore } from './stores/auth.store';
import { useUiStore } from './stores/ui.store';

function AuthenticatedBootstrapView() {
  const user = useAuthStore((state) => state.user);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Cadence</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Signed in as {user?.name ?? user?.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/settings/profile"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Profile</span>
            </Link>
            <button
              type="button"
              onClick={() => void authApi.logout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
        <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <div className="flex justify-between gap-2">
            <dt className="font-medium">Account Email</dt>
            <dd>{user?.email}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="font-medium">API Endpoint</dt>
            <dd className="truncate font-mono">{env.apiUrl}</dd>
          </div>
        </dl>
      </section>
    </main>
  );
}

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
            <Route path="/" element={<AuthenticatedBootstrapView />} />
            <Route path="/settings/profile" element={<ProfileSettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
