import { zipSync } from 'fflate';
import { getSource } from '@/core/document/sources';
import type { Page, PageSource } from '@/core/document/types';
import { releaseCanvas, renderPdfPage } from '@/core/render/rasterize';
import { encodeImage } from './encode-image';
import type { ExportOptions } from './export-pdf';
import { pageFileName } from './file-names';
import { outputPageSize, rasterPixels, type Size } from './layout';
import { type ExportSettings, type ImageFormat, QUALITY_PRESETS } from './settings';

export interface ExportedFile {
  name: string;
  blob: Blob;
}

const EXTENSIONS: Record<ImageFormat, string> = { jpeg: 'jpg', png: 'png' };
const MIME_TYPES: Record<ImageFormat, string> = { jpeg: 'image/jpeg', png: 'image/png' };

/**
 * One image per page at the chosen DPI: a single file for one page, a ZIP for several. Runs on
 * the main thread because PDF pages are rendered by pdf.js, which lives here.
 */
export async function exportImages(
  pages: readonly Page[],
  settings: ExportSettings,
  baseName: string,
  { signal, onProgress }: ExportOptions = {},
): Promise<ExportedFile> {
  const { dpi, jpegQuality } = QUALITY_PRESETS[settings.quality];
  const extension = EXTENSIONS[settings.imageFormat];
  const files: Record<string, Uint8Array> = {};
  let single: Uint8Array | undefined;

  for (const [index, page] of pages.entries()) {
    signal?.throwIfAborted();
    // Image exports keep each page's own shape; paper size only applies to PDF.
    const placed = outputPageSize(page.source, 'original', 'auto');
    const natural = page.source.kind === 'image' ? page.source : undefined;
    const pixels = rasterPixels(placed, dpi, natural);
    const bytes = await encodePage(page.source, pixels, settings.imageFormat, jpegQuality);
    files[pageFileName(baseName, index, pages.length, extension)] = bytes;
    single = bytes;
    onProgress?.(index + 1, pages.length);
  }
  signal?.throwIfAborted();

  if (pages.length === 1 && single) {
    return {
      name: `${baseName}.${extension}`,
      blob: new Blob([single as Uint8Array<ArrayBuffer>], {
        type: MIME_TYPES[settings.imageFormat],
      }),
    };
  }
  // JPEG and PNG are already compressed; storing them is as small as deflating, and much faster.
  const zip = zipSync(files, { level: 0 });
  return {
    name: `${baseName}.zip`,
    blob: new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }),
  };
}

async function encodePage(
  source: PageSource,
  pixels: Size,
  format: ImageFormat,
  jpegQuality: number,
): Promise<Uint8Array> {
  const loaded = getSource(source.sourceId);
  if (!loaded) throw new Error(`Unknown source ${source.sourceId}`);
  if (loaded.kind === 'image') return encodeImage(loaded.blob, pixels, format, jpegQuality);
  if (source.kind !== 'pdf') throw new Error('PDF source expected');

  const canvas = await renderPdfPage(loaded.pdf, source.pageIndex, pixels.width);
  try {
    return await encodeImage(canvas, pixels, format, jpegQuality);
  } finally {
    releaseCanvas(canvas);
  }
}
