import { proxy, wrap } from 'comlink';
import { getSource } from '@/core/document/sources';
import type { Page, SourceId } from '@/core/document/types';
import { abortable } from '@/lib/abort';
import type { PdfExportWorkerApi } from '@/workers/pdf-export.worker';
import type { PdfSourceData } from './build-pdf';
import { planPdfExport } from './plan';
import { type ExportSettings, QUALITY_PRESETS } from './settings';

export interface ExportOptions {
  signal?: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

/** Builds the PDF in a dedicated worker, so a long export never blocks the editor. */
export async function exportPdf(
  pages: readonly Page[],
  settings: ExportSettings,
  title: string,
  { signal, onProgress }: ExportOptions = {},
): Promise<Blob> {
  const pdfSources: Record<SourceId, PdfSourceData> = {};
  const imageSources: Record<SourceId, Blob> = {};
  for (const { source } of pages) {
    const loaded = getSource(source.sourceId);
    if (!loaded) throw new Error(`Unknown source ${source.sourceId}`);
    if (loaded.kind === 'pdf') {
      pdfSources[loaded.id] = { bytes: loaded.bytes, password: loaded.password };
    } else {
      imageSources[loaded.id] = loaded.blob;
    }
  }

  const worker = new Worker(new URL('../../workers/pdf-export.worker.ts', import.meta.url), {
    type: 'module',
    name: 'pdf-export',
  });
  try {
    const api = wrap<PdfExportWorkerApi>(worker);
    const bytes = await abortable(
      api.build(
        {
          pages: planPdfExport(pages, settings),
          pdfSources,
          imageSources,
          title,
          jpegQuality: QUALITY_PRESETS[settings.quality].jpegQuality,
        },
        proxy((done: number, total: number) => onProgress?.(done, total)),
      ),
      signal,
    );
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  } finally {
    // Terminating also stops a build that was aborted halfway.
    worker.terminate();
  }
}
