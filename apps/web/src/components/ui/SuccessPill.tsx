import { CheckCircle2 } from 'lucide-react';

export interface SuccessPillProps {
  message?: string | null;
}

export function SuccessPill({ message }: SuccessPillProps) {
  if (!message) {
    return null;
  }

  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
    >
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </span>
  );
}
