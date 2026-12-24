import { Layers } from 'lucide-react';
import type { ReactNode } from 'react';
import { ThemeToggleButton } from '../ui/ThemeToggleButton';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  footer?: ReactNode;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, footer, children }: AuthLayoutProps) {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-slate-50 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] px-4 py-10 text-slate-900 dark:bg-slate-950 dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)] dark:text-slate-100">
      <ThemeToggleButton className="fixed top-4 right-4" />

      <section className="w-full max-w-[440px] rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Cadence
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Agile Sprint &amp; Engineering Task Management
            </p>
          </div>
        </div>

        <header className="mt-6">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </header>

        <div className="mt-6">{children}</div>

        {footer ? (
          <footer className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
            {footer}
          </footer>
        ) : null}
      </section>
    </main>
  );
}
