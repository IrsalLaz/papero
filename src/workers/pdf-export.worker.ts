import { expose, transfer } from 'comlink';
import { type BuildPdfInput, buildPdf } from '@/core/export/build-pdf';

const api = {
  async build(
    job: BuildPdfInput,
    onProgress: (done: number, total: number) => void,
  ): Promise<Uint8Array> {
    const bytes = await buildPdf(job, onProgress);
    // Hand the buffer over instead of copying a possibly large PDF.
    return transfer(bytes, [bytes.buffer as ArrayBuffer]);
  },
};

export type PdfExportWorkerApi = typeof api;

expose(api);
