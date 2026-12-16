import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { authApi } from './lib/auth-api';
import { useAuthStore } from './stores/auth.store';
import { useUiStore } from './stores/ui.store';

describe('App bootstrap & routing', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearSession();
    useUiStore.setState({ theme: 'light' });
    document.documentElement.classList.remove('dark');
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors to the Cadence Sign in page', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Sign in to Cadence' })).toBeInTheDocument();
    expect(screen.getByText('Cadence')).toBeInTheDocument();
  });

  it('renders authenticated bootstrap view when a valid session exists', async () => {
    const userProfile = {
      id: 'user-1',
      email: 'alice@cadence.dev',
      name: 'Alice Johnson',
      avatarUrl: null,
      createdAt: '2026-12-16T12:00:00.000Z',
      updatedAt: '2026-12-16T12:00:00.000Z',
    };

    vi.spyOn(authApi, 'getMe').mockResolvedValue(userProfile);

    useAuthStore.getState().setSession({
      user: userProfile,
      tokens: {
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    });

    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Cadence' })).toBeInTheDocument();
    expect(screen.getByText(/Signed in as Alice Johnson/i)).toBeInTheDocument();
    expect(screen.getByText('http://localhost:3001/api/v1')).toBeInTheDocument();
  });

  it('toggles theme state in Zustand UI store and updates document root class', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(useUiStore.getState().theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
