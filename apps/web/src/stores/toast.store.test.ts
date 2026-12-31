import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast, useToastStore } from './toast.store';

describe('toast.store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useToastStore.getState().clearToasts();
  });

  afterEach(() => {
    useToastStore.getState().clearToasts();
    vi.useRealTimers();
  });

  it('adds, caps at 4 visible items, auto-dismisses, and supports manual dismiss', () => {
    const firstId = toast.info('Notice 1');
    toast.success('Success 2', 'Saved cleanly');
    toast.error('Error 3');
    toast.info('Notice 4');
    toast.success('Success 5');

    const current = useToastStore.getState().toasts;
    expect(current).toHaveLength(4);
    expect(current.some((item) => item.id === firstId)).toBe(false);
    expect(current[3].title).toBe('Success 5');

    const secondId = current[0].id;
    toast.dismiss(secondId);
    expect(useToastStore.getState().toasts.some((item) => item.id === secondId)).toBe(false);

    vi.advanceTimersByTime(6000);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
