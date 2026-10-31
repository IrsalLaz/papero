import { zipSync } from 'fflate';
import type { Page } from '@/core/document/types';
import { editedSize } from '@/core/geometry/quad';
import { renderView, viewOf } from '@/core/pipeline/render-view';
import { releaseCanvas } from '@/core/render/rasterize';
import { encodeImage } from './encode-image';
import type { ExportOptions } from './export-pdf';
import { pageFileName } from './file-names';
import { outputPageSize, rasterPixels } from './layout';
import { type ExportSettings, type ImageFormat, QUALITY_PRESETS } from './settings';

export interface ExportedFile {
  name: string;
  blob: Blob;
}

const EXTENSIONS: Record<ImageFormat, string> = { jpeg: 'jpg', png: 'png' };
const MIME_TYPES: Record<ImageFormat, string> = { jpeg: 'image/jpeg', png: 'image/png' };

/**
 * One image per page, with its edits, at the chosen DPI: a single file for one page, a ZIP for
 * several. Runs on the main thread because PDF pages are rendered by pdf.js, which lives here.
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
    const content = editedSize(page.source, page.edits);
    const placed = outputPageSize({ kind: page.source.kind, ...content }, 'original', 'auto');
    const pixels = rasterPixels(placed, dpi, page.source.kind === 'image' ? content : undefined);

    const canvas = await renderView(page.source, viewOf(page.edits), pixels.width);
    let bytes: Uint8Array;
    try {
      bytes = await encodeImage(canvas, pixels, settings.imageFormat, jpegQuality);
    } finally {
      releaseCanvas(canvas);
    }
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
