import type { AuthTokens, UserProfile } from '@cadence/shared-types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY, useAuthStore } from '../stores/auth.store';
import { apiClient } from './api-client';
import { isApiClientError, toFieldErrorMap } from './api-error';
import { authApi, bootstrapAuthSession } from './auth-api';

const sampleUser: UserProfile = {
  id: 'user-1',
  email: 'alice@cadence.dev',
  name: 'Alice Johnson',
  avatarUrl: null,
  createdAt: '2026-12-16T12:00:00.000Z',
  updatedAt: '2026-12-16T12:00:00.000Z',
};

const initialTokens: AuthTokens = {
  accessToken: 'expired-access-token',
  refreshToken: 'initial-refresh-token',
  tokenType: 'Bearer',
  expiresIn: 900,
};

const refreshedTokens: AuthTokens = {
  accessToken: 'fresh-access-token',
  refreshToken: 'rotated-refresh-token',
  tokenType: 'Bearer',
  expiresIn: 900,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('apiClient silent refresh interceptor & authApi', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('retries a 401 request once after silently refreshing tokens and deduplicates parallel refreshes', async () => {
    useAuthStore.getState().setSession({ user: sampleUser, tokens: initialTokens });

    let refreshCallCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const authHeader = (init?.headers as Record<string, string> | undefined)?.Authorization;

      if (url.endsWith('/auth/refresh')) {
        refreshCallCount += 1;
        return jsonResponse(refreshedTokens, 200);
      }

      if (url.endsWith('/users/me') || url.endsWith('/tasks')) {
        if (authHeader === 'Bearer expired-access-token') {
          return jsonResponse(
            {
              success: false,
              statusCode: 401,
              error: 'Unauthorized',
              message: 'Token expired',
              path: '/api/v1/users/me',
              timestamp: '2026-12-16T12:00:00.000Z',
            },
            401,
          );
        }

        if (authHeader === 'Bearer fresh-access-token') {
          return jsonResponse(url.endsWith('/users/me') ? sampleUser : { items: [] }, 200);
        }
      }

      return jsonResponse({ message: 'Unexpected call' }, 500);
    });

    vi.stubGlobal('fetch', fetchMock);

    const [meResult, tasksResult] = await Promise.all([
      authApi.getMe(),
      apiClient.get<{ items: unknown[] }>('/tasks'),
    ]);

    expect(meResult).toEqual(sampleUser);
    expect(tasksResult).toEqual({ items: [] });
    expect(refreshCallCount).toBe(1);
    expect(useAuthStore.getState().tokens).toEqual(refreshedTokens);
  });

  it('clears the auth session when silent token refresh fails with 401', async () => {
    useAuthStore.getState().setSession({ user: sampleUser, tokens: initialTokens });

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        return jsonResponse(
          {
            success: false,
            statusCode: 401,
            error: 'Unauthorized',
            message: 'Refresh token has been revoked',
            path: '/api/v1/auth/refresh',
            timestamp: '2026-12-16T12:00:00.000Z',
          },
          401,
        );
      }

      return jsonResponse(
        {
          success: false,
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Access token expired',
          path: '/api/v1/users/me',
          timestamp: '2026-12-16T12:00:00.000Z',
        },
        401,
      );
    });

    vi.stubGlobal('fetch', fetchMock);

    await expect(authApi.getMe()).rejects.toMatchObject({
      statusCode: 401,
      message: 'Refresh token has been revoked',
    });

    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().tokens).toBeNull();
  });

  it('parses structured ApiErrorResponse field details without retrying /auth/login on 401', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          success: false,
          statusCode: 409,
          error: 'Conflict',
          message: 'An account with this email already exists',
          details: [
            {
              field: 'email',
              message: 'An account with this email already exists',
              code: 'uniqueEmail',
            },
          ],
          path: '/api/v1/auth/register',
          timestamp: '2026-12-16T12:00:00.000Z',
        },
        409,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    let caughtError: unknown;
    try {
      await authApi.register({
        email: 'alice@cadence.dev',
        name: 'Alice',
        password: 'Password123',
      });
    } catch (error) {
      caughtError = error;
    }

    expect(isApiClientError(caughtError)).toBe(true);
    expect(toFieldErrorMap(caughtError)).toEqual({
      email: 'An account with this email already exists',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('restores session via bootstrapAuthSession and clears local state on logout', async () => {
    useAuthStore.getState().setSession({ user: sampleUser, tokens: refreshedTokens });

    const updatedUser: UserProfile = { ...sampleUser, name: 'Alice Chen' };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/users/me')) {
        return jsonResponse(updatedUser, 200);
      }
      if (url.endsWith('/auth/logout')) {
        return jsonResponse({ loggedOut: true }, 200);
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const restored = await bootstrapAuthSession();
    expect(restored).toEqual(updatedUser);
    expect(useAuthStore.getState().user?.name).toBe('Alice Chen');
    expect(useAuthStore.getState().isInitializing).toBe(false);

    await authApi.logout();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toContain('"isAuthenticated":false');
  });
});
