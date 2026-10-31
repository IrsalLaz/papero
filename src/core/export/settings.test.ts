import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_EXPORT_SETTINGS, loadExportSettings, saveExportSettings } from './settings';

beforeEach(() => {
  localStorage.clear();
});

describe('export settings', () => {
  it('defaults to A4 PDF at standard quality', () => {
    expect(loadExportSettings()).toEqual(DEFAULT_EXPORT_SETTINGS);
    expect(DEFAULT_EXPORT_SETTINGS).toMatchObject({
      format: 'pdf',
      paper: 'a4',
      quality: 'standard',
    });
  });

  it('remembers the last choice', () => {
    const chosen = { ...DEFAULT_EXPORT_SETTINGS, paper: 'f4', quality: 'high' } as const;
    saveExportSettings(chosen);
    expect(loadExportSettings()).toEqual(chosen);
  });

  it('ignores unknown or corrupt values', () => {
    localStorage.setItem(
      'pdf-scan-like:export-settings',
      JSON.stringify({ paper: 'a0', quality: 'high', format: 42 }),
    );
    expect(loadExportSettings()).toEqual({ ...DEFAULT_EXPORT_SETTINGS, quality: 'high' });

    localStorage.setItem('pdf-scan-like:export-settings', '{not json');
    expect(loadExportSettings()).toEqual(DEFAULT_EXPORT_SETTINGS);
  });
});
