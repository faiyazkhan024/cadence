import type { AuthTokens, UserProfile } from '@cadence/shared-types';
import { beforeEach, describe, expect, it } from 'vitest';
import { AUTH_STORAGE_KEY, useAuthStore } from './auth.store';

const sampleUser: UserProfile = {
  id: 'user-1',
  email: 'alice@cadence.dev',
  name: 'Alice Johnson',
  avatarUrl: null,
  createdAt: '2026-12-16T12:00:00.000Z',
  updatedAt: '2026-12-16T12:00:00.000Z',
};

const sampleTokens: AuthTokens = {
  accessToken: 'access-1',
  refreshToken: 'refresh-1',
  tokenType: 'Bearer',
  expiresIn: 900,
};

describe('useAuthStore', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearSession();
  });

  it('sets, updates, persists, and clears auth session state', () => {
    expect(useAuthStore.getState().isAuthenticated).toBe(false);

    useAuthStore.getState().setSession({ user: sampleUser, tokens: sampleTokens });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user).toEqual(sampleUser);
    expect(useAuthStore.getState().tokens).toEqual(sampleTokens);

    const persistedRaw = localStorage.getItem(AUTH_STORAGE_KEY);
    expect(persistedRaw).toBeTruthy();
    expect(persistedRaw).toContain('alice@cadence.dev');

    const updatedTokens: AuthTokens = { ...sampleTokens, accessToken: 'access-2' };
    useAuthStore.getState().setTokens(updatedTokens);
    expect(useAuthStore.getState().tokens?.accessToken).toBe('access-2');

    useAuthStore.getState().setUser({ ...sampleUser, name: 'Alice Updated' });
    expect(useAuthStore.getState().user?.name).toBe('Alice Updated');

    useAuthStore.getState().clearSession();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().tokens).toBeNull();
  });
});
