// @vitest-environment node
import { degrees, PDFDict, PDFDocument, PDFName, StandardFonts } from '@cantoo/pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_EDITS } from '@/core/document/edits';
import type { Page } from '@/core/document/types';
import { buildPdf } from './build-pdf';
import { planPdfExport } from './plan';
import { DEFAULT_EXPORT_SETTINGS } from './settings';

/** A valid 1×1 JPEG, standing in for a rendered raster page. */
const JPEG = Uint8Array.from(
  atob(
    '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  ),
  (char) => char.charCodeAt(0),
);

/** Page 1 is A4 with text; page 2 is Letter turned by /Rotate 90, so it displays landscape. */
async function makeSourcePdf(password?: string): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([595.28, 841.89]).drawText('Halaman satu', { x: 72, y: 720, font, size: 24 });
  const rotated = doc.addPage([612, 792]);
  rotated.drawText('Diputar', { x: 72, y: 720, font, size: 24 });
  rotated.setRotation(degrees(90));
  if (password) doc.encrypt({ userPassword: password, ownerPassword: password });
  return (await doc.save()).slice().buffer;
}

const a4Page: Page = {
  id: 'a',
  source: { kind: 'pdf', sourceId: 'doc', pageIndex: 0, width: 595.28, height: 841.89 },
  edits: DEFAULT_EDITS,
};
const rotatedPage: Page = {
  id: 'b',
  source: { kind: 'pdf', sourceId: 'doc', pageIndex: 1, width: 792, height: 612 },
  edits: DEFAULT_EDITS,
};
const photoPage: Page = {
  id: 'c',
  source: { kind: 'image', sourceId: 'photo', width: 300, height: 400 },
  edits: DEFAULT_EDITS,
};

function resourceCount(page: ReturnType<PDFDocument['getPage']>, kind: 'Font' | 'XObject'): number {
  const dict = page.node.Resources()?.lookupMaybe(PDFName.of(kind), PDFDict);
  return dict?.keys().length ?? 0;
}

function sizes(pdf: PDFDocument) {
  return pdf.getPages().map((page) => {
    const { width, height } = page.getSize();
    return [Math.round(width), Math.round(height)];
  });
}

describe('buildPdf', () => {
  it('keeps PDF pages vector and embeds raster pages', async () => {
    const onProgress = vi.fn();
    const bytes = await buildPdf(
      {
        pages: planPdfExport([a4Page, rotatedPage, photoPage], DEFAULT_EXPORT_SETTINGS),
        pdfSources: { doc: { bytes: await makeSourcePdf() } },
        rasters: { 2: JPEG },
        title: 'tugas',
      },
      onProgress,
    );

    const result = await PDFDocument.load(bytes);
    expect(result.getTitle()).toBe('tugas');
    expect(sizes(result)).toEqual([
      [595, 842],
      [842, 595],
      [595, 842],
    ]);

    const [copied, embedded, photo] = result.getPages();
    if (!copied || !embedded || !photo) throw new Error('missing pages');
    // Copied untouched: its own text and font, no image.
    expect(resourceCount(copied, 'Font')).toBe(1);
    expect(resourceCount(copied, 'XObject')).toBe(0);
    // The rotated page is drawn upright onto landscape A4 as a vector form.
    expect(embedded.getRotation().angle).toBe(0);
    expect(resourceCount(embedded, 'XObject')).toBe(1);
    expect(resourceCount(photo, 'XObject')).toBe(1);

    expect(onProgress.mock.calls).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('applies quarter turns to copied pages without rasterizing them', async () => {
    const turned: Page = { ...a4Page, edits: { ...DEFAULT_EDITS, rotation: 90 } };
    const bytes = await buildPdf({
      pages: planPdfExport([turned], { ...DEFAULT_EXPORT_SETTINGS, paper: 'original' }),
      pdfSources: { doc: { bytes: await makeSourcePdf() } },
      rasters: {},
      title: 'tugas',
    });

    const [page] = (await PDFDocument.load(bytes)).getPages();
    expect(page?.getRotation().angle).toBe(90);
    expect(page && resourceCount(page, 'Font')).toBe(1);
  });

  it('clips content that fills the printable area', async () => {
    const filled: Page = {
      ...rotatedPage,
      edits: { ...DEFAULT_EDITS, layout: { fit: 'cover', marginMm: 10 } },
    };
    const bytes = await buildPdf({
      pages: planPdfExport([filled], DEFAULT_EXPORT_SETTINGS),
      pdfSources: { doc: { bytes: await makeSourcePdf() } },
      rasters: {},
      title: 'tugas',
    });
    const [page] = (await PDFDocument.load(bytes)).getPages();
    expect(page && resourceCount(page, 'XObject')).toBe(1);
  });

  it('copies a duplicated page twice', async () => {
    const bytes = await buildPdf({
      pages: planPdfExport([a4Page, { ...a4Page, id: 'copy' }], DEFAULT_EXPORT_SETTINGS),
      pdfSources: { doc: { bytes: await makeSourcePdf() } },
      rasters: {},
      title: 'tugas',
    });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  });

  it('opens password-protected sources with the remembered password', async () => {
    const bytes = await buildPdf({
      pages: planPdfExport([a4Page, rotatedPage], DEFAULT_EXPORT_SETTINGS),
      pdfSources: { doc: { bytes: await makeSourcePdf('rahasia'), password: 'rahasia' } },
      rasters: {},
      title: 'kontrak',
    });
    const result = await PDFDocument.load(bytes);
    expect(result.isEncrypted).toBe(false);
    expect(result.getPageCount()).toBe(2);
  });
});
