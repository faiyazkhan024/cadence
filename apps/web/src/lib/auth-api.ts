import type {
  AuthSessionResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
  LoginRequest,
  LogoutRequest,
  LogoutResponse,
  RefreshTokenRequest,
  RefreshTokenResponse,
  RegisterRequest,
  UpdateProfileRequest,
  UserProfile,
} from '@cadence/shared-types';
import { useAuthStore } from '../stores/auth.store';
import { useWorkspaceStore } from '../stores/workspace.store';
import { apiClient } from './api-client';
import { isApiClientError } from './api-error';
import { queryClient } from './query-client';

let bootstrapPromise: Promise<UserProfile | null> | null = null;

export const authApi = {
  async register(payload: RegisterRequest): Promise<AuthSessionResponse> {
    const session = await apiClient.post<AuthSessionResponse>('/auth/register', payload, {
      skipAuth: true,
    });
    useAuthStore.getState().setSession(session);
    return session;
  },

  async login(payload: LoginRequest): Promise<AuthSessionResponse> {
    const session = await apiClient.post<AuthSessionResponse>('/auth/login', payload, {
      skipAuth: true,
    });
    useAuthStore.getState().setSession(session);
    return session;
  },

  async refresh(payload: RefreshTokenRequest): Promise<RefreshTokenResponse> {
    const tokens = await apiClient.post<RefreshTokenResponse>('/auth/refresh', payload, {
      skipAuth: true,
    });
    useAuthStore.getState().setTokens(tokens);
    return tokens;
  },

  async logout(options: { allSessions?: boolean } = {}): Promise<LogoutResponse> {
    const refreshToken = useAuthStore.getState().tokens?.refreshToken;
    const payload: LogoutRequest = {
      ...(refreshToken ? { refreshToken } : {}),
      ...(options.allSessions ? { allSessions: true } : {}),
    };

    try {
      if (refreshToken || useAuthStore.getState().tokens?.accessToken) {
        return await apiClient.post<LogoutResponse>('/auth/logout', payload, {
          skipRefreshRetry: true,
        });
      }
      return { loggedOut: true };
    } catch {
      // Always clear local auth state even if server revocation fails or token already expired.
      return { loggedOut: true };
    } finally {
      useAuthStore.getState().clearSession();
      useWorkspaceStore.getState().clearWorkspace();
      queryClient.clear();
    }
  },

  async getMe(): Promise<UserProfile> {
    const profile = await apiClient.get<UserProfile>('/users/me');
    useAuthStore.getState().setUser(profile);
    return profile;
  },

  async updateMe(payload: UpdateProfileRequest): Promise<UserProfile> {
    const profile = await apiClient.patch<UserProfile>('/users/me', payload);
    useAuthStore.getState().setUser(profile);
    return profile;
  },

  async changePassword(payload: ChangePasswordRequest): Promise<ChangePasswordResponse> {
    return apiClient.patch<ChangePasswordResponse>('/users/me/password', payload);
  },
};

/**
 * Restores and validates a persisted auth session on app startup.
 * Deduplicates concurrent invocations (including React StrictMode double-effects).
 */
export async function bootstrapAuthSession(): Promise<UserProfile | null> {
  if (bootstrapPromise) {
    return bootstrapPromise;
  }

  const state = useAuthStore.getState();
  if (!state.tokens?.refreshToken) {
    if (state.isInitializing) {
      state.setInitializing(false);
    }
    return null;
  }

  state.setInitializing(true);

  bootstrapPromise = (async () => {
    try {
      return await authApi.getMe();
    } catch (error) {
      if (isApiClientError(error) && (error.statusCode === 401 || error.statusCode === 403)) {
        useAuthStore.getState().clearSession();
        useWorkspaceStore.getState().clearWorkspace();
        queryClient.clear();
      }
      return null;
    } finally {
      useAuthStore.getState().setInitializing(false);
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}
