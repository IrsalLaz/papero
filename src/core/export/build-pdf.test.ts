// @vitest-environment node
import { degrees, PDFDict, PDFDocument, PDFName, StandardFonts } from '@cantoo/pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_EDITS } from '@/core/document/edits';
import type { Page } from '@/core/document/types';
import { buildPdf, type EncodeImage } from './build-pdf';
import { planPdfExport } from './plan';
import { DEFAULT_EXPORT_SETTINGS } from './settings';

/** A valid 1×1 PNG. */
const PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  ),
  (char) => char.charCodeAt(0),
);

const encodeImage: EncodeImage = vi.fn(async () => ({ bytes: PNG, type: 'png' as const }));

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

const pages: Page[] = [
  {
    id: 'a',
    source: { kind: 'pdf', sourceId: 'doc', pageIndex: 0, width: 595.28, height: 841.89 },
    edits: DEFAULT_EDITS,
  },
  {
    id: 'b',
    source: { kind: 'pdf', sourceId: 'doc', pageIndex: 1, width: 792, height: 612 },
    edits: DEFAULT_EDITS,
  },
  {
    id: 'c',
    source: { kind: 'image', sourceId: 'photo', width: 300, height: 400 },
    edits: DEFAULT_EDITS,
  },
];

/** pdf-lib always writes Font and XObject dictionaries, so count their entries instead. */
function resourceCount(page: ReturnType<PDFDocument['getPage']>, kind: 'Font' | 'XObject'): number {
  const dict = page.node.Resources()?.lookupMaybe(PDFName.of(kind), PDFDict);
  return dict?.keys().length ?? 0;
}

describe('buildPdf', () => {
  it('keeps PDF pages vector and places photos on A4', async () => {
    const onProgress = vi.fn();
    const bytes = await buildPdf(
      {
        pages: planPdfExport(pages, DEFAULT_EXPORT_SETTINGS),
        pdfSources: { doc: { bytes: await makeSourcePdf() } },
        title: 'tugas',
      },
      encodeImage,
      onProgress,
    );

    const result = await PDFDocument.load(bytes);
    expect(result.getTitle()).toBe('tugas');
    const sizes = result.getPages().map((page) => page.getSize());
    expect(sizes.map(({ width, height }) => [Math.round(width), Math.round(height)])).toEqual([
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

    // A 300 × 400 photo is smaller than A4 at 200 DPI, so it keeps its own pixels.
    expect(encodeImage).toHaveBeenCalledWith('photo', { width: 300, height: 400 });
    expect(onProgress.mock.calls).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
  });

  it('copies a duplicated page twice', async () => {
    const first = pages[0] as Page;
    const bytes = await buildPdf(
      {
        pages: planPdfExport([first, { ...first, id: 'copy' }], DEFAULT_EXPORT_SETTINGS),
        pdfSources: { doc: { bytes: await makeSourcePdf() } },
        title: 'tugas',
      },
      encodeImage,
    );
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  });

  it('opens password-protected sources with the remembered password', async () => {
    const bytes = await buildPdf(
      {
        pages: planPdfExport(pages.slice(0, 2), DEFAULT_EXPORT_SETTINGS),
        pdfSources: { doc: { bytes: await makeSourcePdf('rahasia'), password: 'rahasia' } },
        title: 'kontrak',
      },
      encodeImage,
    );
    const result = await PDFDocument.load(bytes);
    expect(result.isEncrypted).toBe(false);
    expect(result.getPageCount()).toBe(2);
  });
});
