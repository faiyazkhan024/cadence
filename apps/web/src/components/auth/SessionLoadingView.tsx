import { Loader2 } from 'lucide-react';

export function SessionLoadingView() {
  return (
    <main
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-700 dark:bg-slate-950 dark:text-slate-300"
    >
      <div className="flex items-center gap-2.5 text-sm font-medium">
        <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden="true" />
        <span>Checking session…</span>
      </div>
    </main>
  );
}
