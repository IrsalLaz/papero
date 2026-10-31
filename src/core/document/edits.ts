import { createId } from '@/lib/id';
import type { Page, PageEdits, PageSource } from './types';

export const DEFAULT_EDITS: PageEdits = {
  rotation: 0,
  straighten: 0,
  layout: { fit: 'contain', marginMm: 0 },
  filter: { preset: 'original', brightness: 0, contrast: 0 },
  scan: { intensity: 0, tone: 'gray', grain: true, dust: true, skew: true, blur: true, seed: 1 },
  annotations: [],
};

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

export function createPage(source: PageSource): Page {
  return {
    id: createId(),
    source,
    // Each page gets its own noise pattern, as each sheet would through a real scanner.
    edits: { ...DEFAULT_EDITS, scan: { ...DEFAULT_EDITS.scan, seed: randomSeed() } },
  };
}

/** True when the filter or scan effect changes any pixel. */
export function hasColorEdits(edits: Pick<PageEdits, 'filter' | 'scan'>): boolean {
  const { filter, scan } = edits;
  return (
    filter.preset !== 'original' ||
    filter.brightness !== 0 ||
    filter.contrast !== 0 ||
    scan.intensity > 0
  );
}

/** True when the page's pixels differ from its source beyond quarter turns. */
export function hasPixelEdits(edits: PageEdits): boolean {
  return edits.quad !== undefined || edits.straighten !== 0 || hasColorEdits(edits);
}
