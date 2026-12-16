import type { RefreshTokenResponse } from '@cadence/shared-types';
import { env } from '../config/env';
import { useAuthStore } from '../stores/auth.store';
import { ApiClientError, parseApiErrorResponse } from './api-error';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined | null>;
  skipAuth?: boolean;
  skipRefreshRetry?: boolean;
  signal?: AbortSignal;
}

const AUTH_NO_REFRESH_PATHS = new Set(['/auth/login', '/auth/register', '/auth/refresh']);

let inFlightRefreshPromise: Promise<RefreshTokenResponse> | null = null;

function buildUrl(
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string {
  const baseUrl = env.apiUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${baseUrl}${normalizedPath}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

function normalizePath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

async function performFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    throw new ApiClientError({
      statusCode: 0,
      error: 'Network Error',
      message:
        error instanceof Error && error.message
          ? `Unable to reach the server (${error.message})`
          : 'Unable to reach the server. Please check your connection.',
      isNetworkError: true,
    });
  }
}

async function parseSuccessResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return (await response.text()) as T;
  }

  return (await response.json()) as T;
}

/**
 * Deduplicates concurrent token refresh attempts into a single `POST /auth/refresh` call
 * so refresh-token rotation never triggers reuse detection across parallel requests.
 */
export async function refreshSessionTokens(): Promise<RefreshTokenResponse> {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  const refreshToken = useAuthStore.getState().tokens?.refreshToken;
  if (!refreshToken) {
    useAuthStore.getState().clearSession();
    throw new ApiClientError({
      statusCode: 401,
      error: 'Unauthorized',
      message: 'Session has expired. Please sign in again.',
    });
  }

  inFlightRefreshPromise = (async () => {
    try {
      const response = await performFetch(buildUrl('/auth/refresh'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        const parsedError = await parseApiErrorResponse(response);
        useAuthStore.getState().clearSession();
        throw parsedError;
      }

      const nextTokens = await parseSuccessResponse<RefreshTokenResponse>(response);
      useAuthStore.getState().setTokens(nextTokens);
      return nextTokens;
    } catch (error) {
      if (error instanceof ApiClientError && !error.isNetworkError) {
        useAuthStore.getState().clearSession();
      }
      throw error;
    } finally {
      inFlightRefreshPromise = null;
    }
  })();

  return inFlightRefreshPromise;
}

/**
 * Executes an HTTP request against the Cadence API with automatic Bearer JWT injection
 * and single-flight silent refresh-token retry on `401 Unauthorized`.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    headers = {},
    query,
    skipAuth = false,
    skipRefreshRetry = false,
    signal,
  } = options;

  const normalizedPath = normalizePath(path);
  const url = buildUrl(normalizedPath, query);

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  let serializedBody: BodyInit | undefined;
  if (body !== undefined) {
    if (body instanceof FormData || typeof body === 'string') {
      serializedBody = body;
    } else {
      requestHeaders['Content-Type'] ??= 'application/json';
      serializedBody = JSON.stringify(body);
    }
  }

  if (!skipAuth) {
    const accessToken = useAuthStore.getState().tokens?.accessToken;
    if (accessToken) {
      requestHeaders.Authorization = `Bearer ${accessToken}`;
    }
  }

  const response = await performFetch(url, {
    method,
    headers: requestHeaders,
    body: serializedBody,
    signal,
  });

  if (response.ok) {
    return parseSuccessResponse<T>(response);
  }

  const shouldAttemptSilentRefresh =
    response.status === 401 &&
    !skipAuth &&
    !skipRefreshRetry &&
    !AUTH_NO_REFRESH_PATHS.has(normalizedPath) &&
    Boolean(useAuthStore.getState().tokens?.refreshToken);

  if (shouldAttemptSilentRefresh) {
    await refreshSessionTokens();
    return apiRequest<T>(path, {
      ...options,
      skipRefreshRetry: true,
    });
  }

  throw await parseApiErrorResponse(response);
}

export const apiClient = {
  request: apiRequest,
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),
  delete: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
};
