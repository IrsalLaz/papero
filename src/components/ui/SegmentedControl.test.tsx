import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl } from './SegmentedControl';

const options = [
  { value: 'small', label: 'Kecil', hint: '150 DPI' },
  { value: 'standard', label: 'Standar', hint: '200 DPI' },
] as const;

describe('SegmentedControl', () => {
  it('is a labelled radio group that reports the chosen value', async () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        name="quality"
        legend="Kualitas"
        value="standard"
        options={options}
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('group', { name: 'Kualitas' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Standar/ })).toBeChecked();

    await userEvent.click(screen.getByRole('radio', { name: /Kecil/ }));
    expect(onChange).toHaveBeenCalledWith('small');
  });
});
