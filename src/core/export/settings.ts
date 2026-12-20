import type { Orientation, PaperSize } from './layout';

export type ExportFormat = 'pdf' | 'images';
export type ImageFormat = 'jpeg' | 'png';
export type Quality = 'small' | 'standard' | 'high';

export interface ExportSettings {
  format: ExportFormat;
  paper: PaperSize;
  orientation: Orientation;
  quality: Quality;
  imageFormat: ImageFormat;
}

/** PRD F15: Kecil 150 DPI, Standar 200 DPI, Tinggi 300 DPI. */
export const QUALITY_PRESETS: Record<Quality, { dpi: number; jpegQuality: number }> = {
  small: { dpi: 150, jpegQuality: 0.72 },
  standard: { dpi: 200, jpegQuality: 0.82 },
  high: { dpi: 300, jpegQuality: 0.9 },
};

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  format: 'pdf',
  paper: 'a4',
  orientation: 'auto',
  quality: 'standard',
  imageFormat: 'jpeg',
};

const OPTIONS = {
  format: ['pdf', 'images'],
  paper: ['original', 'a4', 'f4', 'letter'],
  orientation: ['auto', 'portrait', 'landscape'],
  quality: ['small', 'standard', 'high'],
  imageFormat: ['jpeg', 'png'],
} as const satisfies { [K in keyof ExportSettings]: readonly ExportSettings[K][] };

// The key predates the name Papero; changing it would lose saved settings.
const STORAGE_KEY = 'pdf-scan-like:export-settings';

/** Returns the last settings this browser used, ignoring anything stale or tampered with. */
export function loadExportSettings(): ExportSettings {
  let saved: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (typeof parsed === 'object' && parsed !== null) saved = parsed as Record<string, unknown>;
  } catch {
    // Unreadable storage just means defaults.
  }

  const settings = { ...DEFAULT_EXPORT_SETTINGS };
  for (const key of Object.keys(OPTIONS) as (keyof ExportSettings)[]) {
    const value = saved[key];
    if ((OPTIONS[key] as readonly unknown[]).includes(value)) {
      (settings as Record<keyof ExportSettings, unknown>)[key] = value;
    }
  }
  return settings;
}

export function saveExportSettings(settings: ExportSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Not remembering the choice is acceptable.
  }
}
