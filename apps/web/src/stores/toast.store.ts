import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  durationMs: number;
}

export interface AddToastInput {
  variant?: ToastVariant;
  title: string;
  description?: string;
  durationMs?: number;
}

const MAX_VISIBLE_TOASTS = 4;
const DEFAULT_DURATION_MS: Record<ToastVariant, number> = {
  success: 4000,
  info: 4000,
  error: 5500,
};

const activeTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clearToastTimer(id: string): void {
  const timer = activeTimers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    activeTimers.delete(id);
  }
}

function nextToastId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface ToastState {
  toasts: ToastItem[];
  addToast: (input: AddToastInput) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

export const useToastStore = create<ToastState>()((set, get) => ({
  toasts: [],

  addToast: ({ variant = 'info', title, description, durationMs }) => {
    const id = nextToastId();
    const resolvedDuration = durationMs ?? DEFAULT_DURATION_MS[variant];
    const item: ToastItem = {
      id,
      variant,
      title,
      description,
      durationMs: resolvedDuration,
    };

    set((state) => {
      const next = [...state.toasts, item];
      if (next.length > MAX_VISIBLE_TOASTS) {
        const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
        for (const old of evicted) {
          clearToastTimer(old.id);
        }
        return { toasts: next.slice(-MAX_VISIBLE_TOASTS) };
      }
      return { toasts: next };
    });

    if (resolvedDuration > 0) {
      const timer = setTimeout(() => {
        activeTimers.delete(id);
        get().dismissToast(id);
      }, resolvedDuration);
      activeTimers.set(id, timer);
    }

    return id;
  },

  dismissToast: (id) => {
    clearToastTimer(id);
    set((state) => ({
      toasts: state.toasts.filter((item) => item.id !== id),
    }));
  },

  clearToasts: () => {
    for (const id of activeTimers.keys()) {
      clearToastTimer(id);
    }
    set({ toasts: [] });
  },
}));

export const toast = {
  success: (title: string, description?: string, durationMs?: number) =>
    useToastStore.getState().addToast({ variant: 'success', title, description, durationMs }),
  error: (title: string, description?: string, durationMs?: number) =>
    useToastStore.getState().addToast({ variant: 'error', title, description, durationMs }),
  info: (title: string, description?: string, durationMs?: number) =>
    useToastStore.getState().addToast({ variant: 'info', title, description, durationMs }),
  dismiss: (id: string) => useToastStore.getState().dismissToast(id),
  clear: () => useToastStore.getState().clearToasts(),
};
