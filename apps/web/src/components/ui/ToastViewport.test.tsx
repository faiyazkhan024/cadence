import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { toast, useToastStore } from '../../stores/toast.store';
import { ToastViewport } from './ToastViewport';

describe('ToastViewport', () => {
  afterEach(() => {
    useToastStore.getState().clearToasts();
  });

  it('renders notifications with semantic live roles and dismisses on click', async () => {
    const user = userEvent.setup();
    render(<ToastViewport />);

    expect(screen.queryByLabelText('Notifications')).not.toBeInTheDocument();

    toast.success('Sprint activated', 'Sprint 14 is now active');
    toast.error('Sync failed');

    expect(await screen.findByRole('status')).toHaveTextContent('Sprint activated');
    expect(screen.getByRole('alert')).toHaveTextContent('Sync failed');

    const dismissButtons = screen.getAllByRole('button', { name: 'Dismiss notification' });
    await user.click(dismissButtons[0]);

    expect(screen.queryByText('Sprint activated')).not.toBeInTheDocument();
    expect(screen.getByText('Sync failed')).toBeInTheDocument();
  });
});
