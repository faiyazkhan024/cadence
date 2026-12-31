import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore, type ToastVariant } from '../../stores/toast.store';

const VARIANT_CLASSES: Record<ToastVariant, string> = {
  success:
    'border-emerald-200 bg-white text-slate-900 shadow-lg dark:border-emerald-900/60 dark:bg-slate-900 dark:text-slate-100',
  error:
    'border-rose-200 bg-white text-slate-900 shadow-lg dark:border-rose-900/60 dark:bg-slate-900 dark:text-slate-100',
  info: 'border-indigo-200 bg-white text-slate-900 shadow-lg dark:border-indigo-900/60 dark:bg-slate-900 dark:text-slate-100',
};

const ICON_CLASSES: Record<ToastVariant, string> = {
  success: 'text-emerald-600 dark:text-emerald-400',
  error: 'text-rose-600 dark:text-rose-400',
  info: 'text-indigo-600 dark:text-indigo-400',
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === 'success') {
    return (
      <CheckCircle2 className={`h-4 w-4 shrink-0 ${ICON_CLASSES.success}`} aria-hidden="true" />
    );
  }
  if (variant === 'error') {
    return <AlertCircle className={`h-4 w-4 shrink-0 ${ICON_CLASSES.error}`} aria-hidden="true" />;
  }
  return <Info className={`h-4 w-4 shrink-0 ${ICON_CLASSES.info}`} aria-hidden="true" />;
}

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  const dismissToast = useToastStore((state) => state.dismissToast);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role={item.variant === 'error' ? 'alert' : 'status'}
          aria-live={item.variant === 'error' ? 'assertive' : 'polite'}
          className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 transition-all ${VARIANT_CLASSES[item.variant]}`}
        >
          <div className="mt-0.5">
            <ToastIcon variant={item.variant} />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium leading-snug">{item.title}</p>
            {item.description ? (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {item.description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => dismissToast(item.id)}
            aria-label="Dismiss notification"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
