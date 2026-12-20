import { proxy, transfer, wrap } from 'comlink';
import { loadPdfFonts } from '@/core/annotate/pdf-fonts';
import { getAsset } from '@/core/document/assets';
import { getSource } from '@/core/document/sources';
import type { Page, SourceId } from '@/core/document/types';
import { IMAGE_WORKER_COUNT } from '@/core/pipeline/image-worker';
import { renderView, viewOf } from '@/core/pipeline/render-view';
import { releaseCanvas } from '@/core/render/rasterize';
import { abortable } from '@/lib/abort';
import { forEachConcurrent } from '@/lib/concurrency';
import type { PdfExportWorkerApi } from '@/workers/pdf-export.worker';
import PDF_EXPORT_WORKER_URL from '@/workers/pdf-export.worker?worker&url';
import type { PdfSourceData } from './build-pdf';
import { encodeImage } from './encode-image';
import { planPdfExport } from './plan';
import { type ExportSettings, QUALITY_PRESETS } from './settings';

export { PDF_EXPORT_WORKER_URL };

export interface ExportOptions {
  signal?: AbortSignal;
  /** Overall progress: `done` of `total` steps, where rendering and assembling both count. */
  onProgress?: (done: number, total: number) => void;
}

/**
 * Renders edited pages here (pdf.js lives on the main thread), then assembles the PDF in a
 * dedicated worker so a long export never blocks the editor.
 */
export async function exportPdf(
  pages: readonly Page[],
  settings: ExportSettings,
  title: string,
  { signal, onProgress }: ExportOptions = {},
): Promise<Blob> {
  const plan = planPdfExport(pages, settings);
  const rasterCount = plan.filter((planned) => planned.content.kind === 'raster').length;
  const total = rasterCount + plan.length;
  const { jpegQuality } = QUALITY_PRESETS[settings.quality];

  const rasters: Record<number, Uint8Array> = {};
  let rendered = 0;
  // Several pages at once: pdf.js renders one while the image workers filter the others.
  await forEachConcurrent(plan, IMAGE_WORKER_COUNT, async (planned, index) => {
    const page = pages[index];
    if (planned.content.kind !== 'raster' || !page) return;
    signal?.throwIfAborted();
    const { pixels } = planned.content;
    const canvas = await renderView(page.source, viewOf(page.edits), pixels.width);
    try {
      rasters[index] = await encodeImage(canvas, pixels, 'jpeg', jpegQuality);
    } finally {
      releaseCanvas(canvas);
    }
    onProgress?.(++rendered, total);
  });

  const pdfSources: Record<SourceId, PdfSourceData> = {};
  for (const planned of plan) {
    if (planned.content.kind !== 'pdf-page') continue;
    const loaded = getSource(planned.content.sourceId);
    if (loaded?.kind !== 'pdf') throw new Error(`Unknown PDF source ${planned.content.sourceId}`);
    pdfSources[loaded.id] = { bytes: loaded.bytes, password: loaded.password };
  }

  // Fonts and images for annotations drawn as PDF objects on vector pages.
  const vectorAnnotations = plan.flatMap((planned) =>
    planned.content.kind === 'pdf-page' ? planned.content.annotations : [],
  );
  const fonts = await loadPdfFonts(
    vectorAnnotations.flatMap((a) => (a.kind === 'text' ? [a.font] : [])),
  );
  const images: Record<string, Uint8Array> = {};
  for (const annotation of vectorAnnotations) {
    if (annotation.kind !== 'image' || images[annotation.assetId]) continue;
    const asset = getAsset(annotation.assetId);
    if (asset) images[asset.id] = new Uint8Array(await asset.png.arrayBuffer());
  }

  signal?.throwIfAborted();
  const worker = new Worker(PDF_EXPORT_WORKER_URL, {
    type: 'module',
    name: 'pdf-export',
  });
  try {
    const api = wrap<PdfExportWorkerApi>(worker);
    const job = { pages: plan, pdfSources, rasters, fonts, images, title };
    const bytes = await abortable(
      api.build(
        transfer(
          job,
          Object.values(rasters).map((raster) => raster.buffer as ArrayBuffer),
        ),
        proxy((done: number) => onProgress?.(rasterCount + done, total)),
      ),
      signal,
    );
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  } finally {
    // Terminating also stops a build that was aborted halfway.
    worker.terminate();
  }
}
