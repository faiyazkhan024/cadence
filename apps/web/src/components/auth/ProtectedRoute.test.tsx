import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '../../stores/auth.store';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicOnlyRoute } from './PublicOnlyRoute';

const sampleSession = {
  user: {
    id: 'user-1',
    email: 'alice@cadence.dev',
    name: 'Alice Johnson',
    avatarUrl: null,
    createdAt: '2026-12-16T12:00:00.000Z',
    updatedAt: '2026-12-16T12:00:00.000Z',
  },
  tokens: {
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    tokenType: 'Bearer' as const,
    expiresIn: 900,
  },
};

describe('ProtectedRoute & PublicOnlyRoute', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearSession();
  });

  it('shows loading state while session is initializing, then redirects unauthenticated users to /login', () => {
    useAuthStore.setState({ isInitializing: true, isAuthenticated: false });

    const { rerender } = render(
      <MemoryRouter initialEntries={['/projects']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/projects" element={<div>Projects Workspace</div>} />
          </Route>
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Checking session');

    act(() => {
      useAuthStore.setState({ isInitializing: false, isAuthenticated: false });
    });
    rerender(
      <MemoryRouter initialEntries={['/projects']}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/projects" element={<div>Projects Workspace</div>} />
          </Route>
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('renders protected content for authenticated users and redirects them away from PublicOnlyRoute', () => {
    useAuthStore.getState().setSession(sampleSession);

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<PublicOnlyRoute redirectTo="/dashboard" />}>
            <Route path="/login" element={<div>Login Page</div>} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<div>Dashboard Home</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Dashboard Home')).toBeInTheDocument();
  });
});
