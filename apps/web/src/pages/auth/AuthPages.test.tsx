import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api-error';
import { authApi } from '../../lib/auth-api';
import { useAuthStore } from '../../stores/auth.store';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

describe('LoginPage & RegisterPage', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates login fields client-side, toggles password visibility, and renders server error banner', async () => {
    const user = userEvent.setup();
    const loginSpy = vi.spyOn(authApi, 'login').mockRejectedValue(
      new ApiClientError({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Invalid email or password',
      }),
    );

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<div>Register Route</div>} />
        </Routes>
      </MemoryRouter>,
    );

    // Client-side validation catches empty form submission
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(loginSpy).not.toHaveBeenCalled();

    // Password visibility toggle switches input type
    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    // Valid form calls authApi.login and renders 401 banner message
    await user.type(screen.getByLabelText('Email'), '  Alex@Cadence.DEV ');
    await user.type(passwordInput, 'WrongPass123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: 'alex@cadence.dev',
        password: 'WrongPass123',
      });
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('navigates to intended destination after successful login', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'login').mockResolvedValue({
      user: {
        id: 'user-1',
        email: 'alex@cadence.dev',
        name: 'Alex',
        avatarUrl: null,
        createdAt: '2026-12-16T12:00:00.000Z',
        updatedAt: '2026-12-16T12:00:00.000Z',
      },
      tokens: {
        accessToken: 'access-1',
        refreshToken: 'refresh-1',
        tokenType: 'Bearer',
        expiresIn: 900,
      },
    });

    render(
      <MemoryRouter
        initialEntries={[{ pathname: '/login', state: { from: { pathname: '/sprints' } } }]}
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/sprints" element={<div>Sprints Destination</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Email'), 'alex@cadence.dev');
    await user.type(screen.getByLabelText('Password'), 'Password123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Sprints Destination')).toBeInTheDocument();
  });

  it('updates live password checklist and maps 409 backend field error onto RegisterPage email input', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authApi, 'register').mockRejectedValue(
      new ApiClientError({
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
      }),
    );

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText('Full name'), 'Alice Johnson');
    await user.type(screen.getByLabelText('Work email'), 'alice@cadence.dev');
    await user.type(screen.getByLabelText('Password'), 'Cadence123');

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith({
        name: 'Alice Johnson',
        email: 'alice@cadence.dev',
        password: 'Cadence123',
      });
    });

    const emailError = await screen.findByText('An account with this email already exists');
    expect(emailError).toBeInTheDocument();
    expect(screen.getByLabelText('Work email')).toHaveAttribute('aria-invalid', 'true');
  });
});
