import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { healthApi } from '../../lib/health-api';

interface HealthBadgeVisual {
  dotClass: string;
  pillClass: string;
  fullLabel: string;
  shortLabel: string;
}

export function HealthStatusBadge() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['health'],
    queryFn: () => healthApi.getHealth(),
    refetchInterval: 30_000,
    retry: 1,
  });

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

  let visual: HealthBadgeVisual;
  if (isPending && !data) {
    visual = {
      dotClass: 'bg-slate-400',
      pillClass:
        'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
      fullLabel: 'Checking…',
      shortLabel: 'Checking',
    };
  } else if (isError || !data || data.status === 'error') {
    visual = {
      dotClass: 'bg-rose-500',
      pillClass:
        'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
      fullLabel: 'API Offline',
      shortLabel: 'Offline',
    };
  } else if (data.status === 'degraded') {
    visual = {
      dotClass: 'bg-amber-500',
      pillClass:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
      fullLabel: 'DB Degraded',
      shortLabel: 'Degraded',
    };
  } else {
    visual = {
      dotClass: 'bg-emerald-500',
      pillClass:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
      fullLabel: 'API & DB Online',
      shortLabel: 'Online',
    };
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`System health: ${visual.fullLabel}`}
        className={`inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${visual.pillClass}`}
      >
        <span className={`h-2 w-2 rounded-full ${visual.dotClass}`} aria-hidden="true" />
        <span className="hidden sm:inline">{visual.fullLabel}</span>
        <span className="sm:hidden">{visual.shortLabel}</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="System health details"
          className="absolute right-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-lg dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800">
            <span className="font-semibold text-slate-900 dark:text-slate-100">System Health</span>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              aria-label="Refresh health status"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <RefreshCw
                className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>

          <dl className="mt-2.5 space-y-1.5 text-slate-600 dark:text-slate-400">
            <div className="flex justify-between gap-2">
              <dt>API Server</dt>
              <dd className="font-medium uppercase text-slate-900 dark:text-slate-100">
                {data?.services.api ?? (isError ? 'down' : 'checking')}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>PostgreSQL</dt>
              <dd className="font-medium uppercase text-slate-900 dark:text-slate-100">
                {data?.services.database ?? (isError ? 'down' : 'checking')}
              </dd>
            </div>
            {data?.version ? (
              <div className="flex justify-between gap-2">
                <dt>API Version</dt>
                <dd className="font-mono text-slate-800 dark:text-slate-200">{data.version}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
