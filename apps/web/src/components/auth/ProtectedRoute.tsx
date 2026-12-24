import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuthStore } from '../../stores/auth.store';
import { SessionLoadingView } from './SessionLoadingView';

export interface ProtectedRouteProps {
  redirectTo?: string;
  children?: ReactNode;
}

/**
 * Guards authenticated routes, waiting for startup session restoration before redirecting
 * unauthenticated users to `/login` with their intended location preserved.
 */
export function ProtectedRoute({ redirectTo = '/login', children }: ProtectedRouteProps) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isInitializing = useAuthStore((state) => state.isInitializing);
  const location = useLocation();

  if (isInitializing) {
    return <SessionLoadingView />;
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  return children ? <>{children}</> : <Outlet />;
}
