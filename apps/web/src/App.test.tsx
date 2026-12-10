import { render, screen } from '@testing-library/react';
import { App } from './App';
import { useUiStore } from './stores/ui.store';

describe('App bootstrap', () => {
  it('renders Cadence bootstrap shell with configured API URL', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Cadence' })).toBeInTheDocument();
    expect(screen.getByText(/Agile Sprint & Engineering Task Management/i)).toBeInTheDocument();
    expect(screen.getByText('http://localhost:3001/api/v1')).toBeInTheDocument();
  });

  it('toggles theme state in Zustand UI store', () => {
    useUiStore.setState({ theme: 'light' });
    expect(useUiStore.getState().theme).toBe('light');

    useUiStore.getState().toggleTheme();
    expect(useUiStore.getState().theme).toBe('dark');
  });
});
