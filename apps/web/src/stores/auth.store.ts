import type { AuthSessionResponse, AuthTokens, UserProfile } from '@cadence/shared-types';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const AUTH_STORAGE_KEY = 'cadence.auth';

export interface AuthState {
  user: UserProfile | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  setSession: (session: AuthSessionResponse) => void;
  setTokens: (tokens: AuthTokens) => void;
  setUser: (user: UserProfile) => void;
  clearSession: () => void;
  setInitializing: (isInitializing: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      tokens: null,
      isAuthenticated: false,
      isInitializing: false,
      setSession: (session) =>
        set({
          user: session.user,
          tokens: session.tokens,
          isAuthenticated: true,
          isInitializing: false,
        }),
      setTokens: (tokens) =>
        set((state) => ({
          tokens,
          isAuthenticated: Boolean(tokens.accessToken && state.user),
        })),
      setUser: (user) =>
        set((state) => ({
          user,
          isAuthenticated: Boolean(state.tokens?.accessToken),
        })),
      clearSession: () =>
        set({
          user: null,
          tokens: null,
          isAuthenticated: false,
          isInitializing: false,
        }),
      setInitializing: (isInitializing) => set({ isInitializing }),
    }),
    {
      name: AUTH_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        tokens: state.tokens,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const hasTokens = Boolean(state.tokens?.accessToken && state.tokens?.refreshToken);
          state.isAuthenticated = Boolean(hasTokens && state.user);
          state.isInitializing = Boolean(state.tokens?.refreshToken);
        }
      },
    },
  ),
);
