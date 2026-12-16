import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuthStore } from '../../stores/auth.store';
import { SessionLoadingView } from './SessionLoadingView';

interface LocationState {
  from?: {
    pathname?: string;
    search?: string;
  };
}

export interface PublicOnlyRouteProps {
  redirectTo?: string;
  children?: ReactNode;
}

/**
 * Redirects already-authenticated users away from guest-only pages (such as `/login` or `/register`).
 */
export function PublicOnlyRoute({ redirectTo = '/', children }: PublicOnlyRouteProps) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isInitializing = useAuthStore((state) => state.isInitializing);
  const location = useLocation();

  if (isInitializing) {
    return <SessionLoadingView />;
  }

  if (isAuthenticated) {
    const fromState = (location.state as LocationState | null)?.from;
    const target = fromState?.pathname
      ? `${fromState.pathname}${fromState.search ?? ''}`
      : redirectTo;
    return <Navigate to={target} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
