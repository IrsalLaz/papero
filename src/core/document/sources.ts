import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { SourceId } from './types';

/**
 * The binary side of a document. Pages in the store only reference sources by id, which keeps
 * history entries small and serializable.
 */
export type LoadedSource =
  | {
      kind: 'pdf';
      id: SourceId;
      name: string;
      bytes: ArrayBuffer;
      pdf: PDFDocumentProxy;
      /** Only in memory, never persisted: export needs it to decrypt the file again. */
      password?: string;
    }
  | { kind: 'image'; id: SourceId; name: string; blob: Blob };

const sources = new Map<SourceId, LoadedSource>();

export function registerSource(source: LoadedSource): void {
  sources.set(source.id, source);
}

export function getSource(id: SourceId): LoadedSource | undefined {
  return sources.get(id);
}

/** Frees every source; pages that still reference them must be cleared first. */
export async function clearSources(): Promise<void> {
  const pdfs = [...sources.values()].flatMap((source) => (source.kind === 'pdf' ? [source] : []));
  sources.clear();
  await Promise.all(pdfs.map((source) => source.pdf.loadingTask.destroy()));
}
