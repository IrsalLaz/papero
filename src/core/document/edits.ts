import { createId } from '@/lib/id';
import type { Page, PageEdits, PageSource } from './types';

export const DEFAULT_EDITS: PageEdits = {
  rotation: 0,
  straighten: 0,
  layout: { fit: 'contain', marginMm: 0 },
};

export function createPage(source: PageSource): Page {
  return { id: createId(), source, edits: DEFAULT_EDITS };
}

/** True when the page's pixels differ from its source beyond quarter turns. */
export function hasPixelEdits(edits: PageEdits): boolean {
  return edits.quad !== undefined || edits.straighten !== 0;
}
