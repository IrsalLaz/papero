import { describe, expect, it } from 'vitest';
import { DEFAULT_EDITS } from '@/core/document/edits';
import type { Page } from '@/core/document/types';
import { PAPER_SIZES } from './layout';
import { planPdfExport } from './plan';
import { DEFAULT_EXPORT_SETTINGS } from './settings';

const a4Pdf: Page = {
  id: 'p1',
  source: { kind: 'pdf', sourceId: 'doc', pageIndex: 0, width: 595.28, height: 841.89 },
  edits: DEFAULT_EDITS,
};
const letterPdf: Page = {
  id: 'p2',
  source: { kind: 'pdf', sourceId: 'doc', pageIndex: 1, width: 612, height: 792 },
  edits: DEFAULT_EDITS,
};
const photo: Page = {
  id: 'p3',
  source: { kind: 'image', sourceId: 'photo', width: 3000, height: 4000 },
  edits: DEFAULT_EDITS,
};

describe('planPdfExport', () => {
  it('copies PDF pages that already have the paper size and embeds the others', () => {
    const [same, other] = planPdfExport([a4Pdf, letterPdf], DEFAULT_EXPORT_SETTINGS);
    expect(same).toMatchObject({ copyAsIs: true, page: PAPER_SIZES.a4 });
    expect(other).toMatchObject({ copyAsIs: false, page: PAPER_SIZES.a4 });
  });

  it('copies every PDF page untouched for "original" paper', () => {
    const plan = planPdfExport([a4Pdf, letterPdf], {
      ...DEFAULT_EXPORT_SETTINGS,
      paper: 'original',
    });
    expect(plan.map((page) => page.copyAsIs)).toEqual([true, true]);
  });

  it('samples photos at the chosen DPI for their placed size', () => {
    const [standard] = planPdfExport([photo], DEFAULT_EXPORT_SETTINGS);
    const [small] = planPdfExport([photo], { ...DEFAULT_EXPORT_SETTINGS, quality: 'small' });

    expect(standard?.content).toEqual({
      kind: 'image',
      sourceId: 'photo',
      pixels: { width: 1654, height: 2205 },
    });
    expect(small?.content).toMatchObject({ pixels: { width: 1240, height: 1654 } });
  });
});
