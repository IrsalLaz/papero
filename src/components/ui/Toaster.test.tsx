import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from './Toaster';
import { showToast, useToastStore } from './toast-store';

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
});

describe('Toaster', () => {
  it('announces toasts in a live region and lets the user dismiss them', async () => {
    render(<Toaster />);
    act(() => showToast('warning', 'File besar'));

    const region = screen.getByRole('region', { name: 'Notifikasi' });
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('File besar');

    await userEvent.click(screen.getByRole('button', { name: 'Tutup' }));
    expect(region).not.toHaveTextContent('File besar');
  });

  it('runs the toast action and closes the toast', async () => {
    const onClick = vi.fn();
    render(<Toaster />);
    act(() => showToast('info', 'Halaman dihapus', { label: 'Urungkan', onClick }));

    await userEvent.click(screen.getByRole('button', { name: 'Urungkan' }));

    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByText('Halaman dihapus')).not.toBeInTheDocument();
  });

  it('keeps only the most recent toasts', () => {
    render(<Toaster />);
    act(() => {
      for (let i = 1; i <= 6; i++) showToast('info', `Pesan ${i}`);
    });
    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual([
      'Pesan 3',
      'Pesan 4',
      'Pesan 5',
      'Pesan 6',
    ]);
  });
});
