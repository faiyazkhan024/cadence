import type { UserProfile } from '@cadence/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError } from '../../lib/api-error';
import { authApi } from '../../lib/auth-api';
import { useAuthStore } from '../../stores/auth.store';
import { ProfileSettingsPage } from './ProfileSettingsPage';

const initialProfile: UserProfile = {
  id: 'user-1',
  email: 'alice@cadence.dev',
  name: 'Alice Johnson',
  avatarUrl: null,
  createdAt: '2026-12-16T12:00:00.000Z',
  updatedAt: '2026-12-16T12:00:00.000Z',
};

function renderProfileSettings(profile: UserProfile = initialProfile) {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  useAuthStore.getState().setSession({
    user: profile,
    tokens: {
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      tokenType: 'Bearer',
      expiresIn: 900,
    },
  });

  vi.spyOn(authApi, 'getMe').mockResolvedValue(profile);

  return render(
    <QueryClientProvider client={testQueryClient}>
      <MemoryRouter initialEntries={['/settings/profile']}>
        <Routes>
          <Route path="/settings/profile" element={<ProfileSettingsPage />} />
          <Route path="/" element={<div>Workspace Home</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ProfileSettingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays user profile with initials fallback, updates name/avatarUrl, and clears avatar', async () => {
    const user = userEvent.setup();
    renderProfileSettings();

    expect(await screen.findByRole('heading', { name: 'Profile Settings' })).toBeInTheDocument();
    expect(screen.getByLabelText('Alice Johnson initials')).toHaveTextContent('AJ');
    expect(screen.getByLabelText('Email')).toBeDisabled();

    const saveButton = screen.getByRole('button', { name: 'Save changes' });
    expect(saveButton).toBeDisabled();

    const updatedProfile: UserProfile = {
      ...initialProfile,
      name: 'Alice Chen',
      avatarUrl: 'https://cdn.example.com/alice.png',
    };
    const updateSpy = vi.spyOn(authApi, 'updateMe').mockResolvedValueOnce(updatedProfile);

    const nameInput = screen.getByLabelText('Full name');
    const avatarInput = screen.getByLabelText('Avatar URL');

    await user.clear(nameInput);
    await user.type(nameInput, 'Alice Chen');
    await user.type(avatarInput, 'https://cdn.example.com/alice.png');

    expect(saveButton).toBeEnabled();
    await user.click(saveButton);

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({
        name: 'Alice Chen',
        avatarUrl: 'https://cdn.example.com/alice.png',
      });
    });

    expect(await screen.findByText('Profile saved')).toBeInTheDocument();
    expect(screen.getByAltText('Alice Chen avatar')).toHaveAttribute(
      'src',
      'https://cdn.example.com/alice.png',
    );

    // Removing avatar marks form dirty and saves avatarUrl: null
    const clearedProfile: UserProfile = { ...updatedProfile, avatarUrl: null };
    updateSpy.mockResolvedValueOnce(clearedProfile);

    await user.click(screen.getByRole('button', { name: 'Remove avatar' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenLastCalledWith({
        name: 'Alice Chen',
        avatarUrl: null,
      });
    });
  });

  it('validates invalid avatarUrl client-side without calling API', async () => {
    const user = userEvent.setup();
    const updateSpy = vi.spyOn(authApi, 'updateMe');
    renderProfileSettings();

    await user.type(screen.getByLabelText('Avatar URL'), 'javascript:alert(1)');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(
      await screen.findByText('Avatar URL must be a valid http or https URL'),
    ).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('validates password confirmation, maps 400 invalidCurrentPassword, and resets on success', async () => {
    const user = userEvent.setup();
    renderProfileSettings();

    const changeSpy = vi
      .spyOn(authApi, 'changePassword')
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Validation failed',
          details: [
            {
              field: 'currentPassword',
              message: 'Current password is incorrect',
              code: 'invalidCurrentPassword',
            },
          ],
        }),
      )
      .mockResolvedValueOnce({ passwordUpdated: true });

    const currentInput = screen.getByLabelText('Current password');
    const newInput = screen.getByLabelText('New password');
    const confirmInput = screen.getByLabelText('Confirm new password');

    // Mismatched confirm password fails client-side
    await user.type(currentInput, 'OldPass123');
    await user.type(newInput, 'NewPass456');
    await user.type(confirmInput, 'Mismatch999');
    await user.click(screen.getByRole('button', { name: 'Update password' }));

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(changeSpy).not.toHaveBeenCalled();

    // Backend wrong current password maps directly onto currentPassword field
    await user.clear(confirmInput);
    await user.type(confirmInput, 'NewPass456');
    await user.click(screen.getByRole('button', { name: 'Update password' }));

    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument();
    expect(currentInput).toHaveAttribute('aria-invalid', 'true');

    // Corrected current password succeeds and clears inputs
    await user.clear(currentInput);
    await user.type(currentInput, 'CorrectOld123');
    await user.click(screen.getByRole('button', { name: 'Update password' }));

    await waitFor(() => {
      expect(changeSpy).toHaveBeenLastCalledWith({
        currentPassword: 'CorrectOld123',
        newPassword: 'NewPass456',
      });
    });

    expect(await screen.findByText('Password updated')).toBeInTheDocument();
    expect(currentInput).toHaveValue('');
    expect(newInput).toHaveValue('');
    expect(confirmInput).toHaveValue('');
  });

  it('calls authApi.logout when Sign out is clicked', async () => {
    const user = userEvent.setup();
    const logoutSpy = vi.spyOn(authApi, 'logout').mockResolvedValue({ loggedOut: true });
    renderProfileSettings();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});
