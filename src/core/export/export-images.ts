import { zipSync } from 'fflate';
import type { Page } from '@/core/document/types';
import { editedSize } from '@/core/geometry/quad';
import { IMAGE_WORKER_COUNT } from '@/core/pipeline/image-worker';
import { renderView, viewOf } from '@/core/pipeline/render-view';
import { releaseCanvas } from '@/core/render/rasterize';
import { forEachConcurrent } from '@/lib/concurrency';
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
  const encoded: Uint8Array[] = [];
  let done = 0;

  // Several pages at once: pdf.js renders one while the image workers filter the others.
  await forEachConcurrent(pages, IMAGE_WORKER_COUNT, async (page, index) => {
    signal?.throwIfAborted();
    // Image exports keep each page's own shape; paper size only applies to PDF.
    const content = editedSize(page.source, page.edits);
    const dpiOfSource = page.source.kind === 'image' ? page.source.dpi : undefined;
    const placed = outputPageSize(
      { kind: page.source.kind, ...content, dpi: dpiOfSource },
      'original',
      'auto',
    );
    const pixels = rasterPixels(placed, dpi, page.source.kind === 'image' ? content : undefined);

    const canvas = await renderView(page.source, viewOf(page.edits), pixels.width);
    try {
      encoded[index] = await encodeImage(canvas, pixels, settings.imageFormat, jpegQuality);
    } finally {
      releaseCanvas(canvas);
    }
    onProgress?.(++done, pages.length);
  });
  signal?.throwIfAborted();

  const single = encoded[0];
  if (pages.length === 1 && single) {
    return {
      name: `${baseName}.${extension}`,
      blob: new Blob([single as Uint8Array<ArrayBuffer>], {
        type: MIME_TYPES[settings.imageFormat],
      }),
    };
  }
  // JPEG and PNG are already compressed; storing them is as small as deflating, and much faster.
  // Built in page order, so the ZIP lists the pages in order too.
  const files = Object.fromEntries(
    encoded.map((bytes, index) => [pageFileName(baseName, index, pages.length, extension), bytes]),
  );
  const zip = zipSync(files, { level: 0 });
  return {
    name: `${baseName}.zip`,
    blob: new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }),
  };
}
