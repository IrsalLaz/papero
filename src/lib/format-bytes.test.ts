import { describe, expect, it } from 'vitest';
import { formatBytes } from './format-bytes';

describe('formatBytes', () => {
  it('uses the decimal comma in Indonesian', () => {
    expect(formatBytes(1.4 * 1024 * 1024, 'id')).toBe('1,4 MB');
  });

  it('uses the decimal point in English', () => {
    expect(formatBytes(1.4 * 1024 * 1024, 'en')).toBe('1.4 MB');
  });

  it('drops decimals for larger values', () => {
    expect(formatBytes(512 * 1024, 'id')).toBe('512 kB');
    expect(formatBytes(23.6 * 1024 * 1024, 'en')).toBe('24 MB');
  });
});
