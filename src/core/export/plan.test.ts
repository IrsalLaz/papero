import { describe, expect, it } from 'vitest';
import { DEFAULT_EDITS } from '@/core/document/edits';
import type { Page, PageEdits } from '@/core/document/types';
import { PAPER_SIZES } from './layout';
import { placeOnPaper, planPdfExport } from './plan';
import { DEFAULT_EXPORT_SETTINGS } from './settings';

function pdfPage(width: number, height: number, edits: Partial<PageEdits> = {}): Page {
  return {
    id: `p${width}`,
    source: { kind: 'pdf', sourceId: 'doc', pageIndex: 0, width, height },
    edits: { ...DEFAULT_EDITS, ...edits },
  };
}

const photo: Page = {
  id: 'photo',
  source: { kind: 'image', sourceId: 'photo', width: 3000, height: 4000 },
  edits: DEFAULT_EDITS,
};

describe('planPdfExport', () => {
  it('copies PDF pages that already have the paper size and embeds the others', () => {
    const [same, other] = planPdfExport(
      [pdfPage(595.28, 841.89), pdfPage(612, 792)],
      DEFAULT_EXPORT_SETTINGS,
    );
    expect(same).toMatchObject({ copyAsIs: true, page: PAPER_SIZES.a4 });
    expect(other).toMatchObject({ copyAsIs: false, page: PAPER_SIZES.a4 });
    expect(other?.content.kind).toBe('pdf-page');
  });

  it('copies every untouched PDF page for "original" paper, turned pages included', () => {
    const plan = planPdfExport([pdfPage(595.28, 841.89), pdfPage(612, 792, { rotation: 90 })], {
      ...DEFAULT_EXPORT_SETTINGS,
      paper: 'original',
    });
    expect(plan.map((page) => page.copyAsIs)).toEqual([true, true]);
    expect(plan[1]).toMatchObject({
      content: { kind: 'pdf-page', rotation: 90 },
      page: { width: 792, height: 612 },
    });
  });

  it('rasterizes PDF pages that were cropped or straightened', () => {
    const cropped = pdfPage(595.28, 841.89, {
      quad: [
        { x: 0, y: 0 },
        { x: 0.5, y: 0 },
        { x: 0.5, y: 0.5 },
        { x: 0, y: 0.5 },
      ],
    });
    const straightened = pdfPage(595.28, 841.89, { straighten: 2 });
    const plan = planPdfExport([cropped, straightened], DEFAULT_EXPORT_SETTINGS);
    expect(plan.map((page) => page.content.kind)).toEqual(['raster', 'raster']);
  });

  it('samples photos at the chosen DPI for their placed size', () => {
    const [standard] = planPdfExport([photo], DEFAULT_EXPORT_SETTINGS);
    const [small] = planPdfExport([photo], { ...DEFAULT_EXPORT_SETTINGS, quality: 'small' });

    expect(standard?.content).toEqual({ kind: 'raster', pixels: { width: 1654, height: 2205 } });
    expect(small?.content).toMatchObject({ pixels: { width: 1240, height: 1654 } });
  });

  it('keeps margins and never copies a page that has them', () => {
    const [plan] = planPdfExport(
      [pdfPage(595.28, 841.89, { layout: { fit: 'contain', marginMm: 10 } })],
      DEFAULT_EXPORT_SETTINGS,
    );
    expect(plan?.copyAsIs).toBe(false);
    expect(plan?.placement.x).toBeGreaterThanOrEqual(28.3);
  });
});

describe('placeOnPaper', () => {
  const page = { width: 600, height: 800 };

  it('fits inside the page', () => {
    const { placement, clip } = placeOnPaper({ width: 100, height: 100 }, page, {
      fit: 'contain',
      marginMm: 0,
    });
    expect(placement).toEqual({ x: 0, y: 100, width: 600, height: 600 });
    expect(clip).toBeUndefined();
  });

  it('fills the printable area and clips the overflow', () => {
    const { placement, clip } = placeOnPaper({ width: 100, height: 100 }, page, {
      fit: 'cover',
      marginMm: 25.4,
    });
    // 25.4 mm is one inch: 72 pt on every side.
    expect(clip).toEqual({ x: 72, y: 72, width: 456, height: 656 });
    expect(placement.width).toBeCloseTo(656);
    expect(placement.height).toBeCloseTo(656);
  });
});
