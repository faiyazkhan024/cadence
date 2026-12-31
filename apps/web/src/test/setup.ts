import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { useToastStore } from '../stores/toast.store';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

afterEach(() => {
  useToastStore.getState().clearToasts();
});
