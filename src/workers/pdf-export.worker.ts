import { expose, transfer } from 'comlink';
import type { SourceId } from '@/core/document/types';
import { type BuildPdfInput, buildPdf } from '@/core/export/build-pdf';
import { encodeImage } from '@/core/export/encode-image';

export interface PdfExportJob extends BuildPdfInput {
  imageSources: Readonly<Record<SourceId, Blob>>;
  jpegQuality: number;
}

const api = {
  async build(
    job: PdfExportJob,
    onProgress: (done: number, total: number) => void,
  ): Promise<Uint8Array> {
    const bytes = await buildPdf(
      job,
      async (sourceId, pixels) => {
        const blob = job.imageSources[sourceId];
        if (!blob) throw new Error(`Missing image source ${sourceId}`);
        return { bytes: await encodeImage(blob, pixels, 'jpeg', job.jpegQuality), type: 'jpeg' };
      },
      onProgress,
    );
    // Hand the buffer over instead of copying a possibly large PDF.
    return transfer(bytes, [bytes.buffer as ArrayBuffer]);
  },
};

export type PdfExportWorkerApi = typeof api;

expose(api);
