import type { HealthCheckResponse } from '@cadence/shared-types';
import { QueryClientProvider } from '@tanstack/react-query';
import { Layers } from 'lucide-react';
import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { env } from './config/env';
import { bootstrapAuthSession } from './lib/auth-api';
import { queryClient } from './lib/query-client';

const placeholderHealth: HealthCheckResponse['status'] = 'ok';

function BootstrapView() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Cadence</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Agile Sprint &amp; Engineering Task Management
            </p>
          </div>
        </div>
        <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <div className="flex justify-between gap-2">
            <dt className="font-medium">Frontend Status</dt>
            <dd className="uppercase">{placeholderHealth}</dd>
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
  useEffect(() => {
    void bootstrapAuthSession();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<BootstrapView />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
