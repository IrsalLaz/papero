import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './EmptyState';
import { importIntoDocument } from './import-into-document';

vi.mock('./import-into-document', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./import-into-document')>()),
  importIntoDocument: vi.fn(async () => {}),
}));

describe('EmptyState', () => {
  it('states the privacy promise next to the file picker', () => {
    render(<EmptyState />);
    expect(
      screen.getByRole('heading', { name: 'Rapikan dokumen tanpa mengunggahnya' }),
    ).toBeInTheDocument();
    expect(screen.getByText('File diproses di perangkat Anda, tidak diunggah')).toBeInTheDocument();
  });

  it('imports the files the user picks', async () => {
    const { container } = render(<EmptyState />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('file input missing');
    expect(input.accept).toContain('application/pdf');

    const pdf = new File(['%PDF'], 'tugas.pdf', { type: 'application/pdf' });
    await userEvent.upload(input, pdf);

    expect(importIntoDocument).toHaveBeenCalledWith([pdf]);
  });
});
