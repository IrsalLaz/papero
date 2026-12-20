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

/** Size of the file behind a source, in bytes. */
export function sourceBytes(source: LoadedSource): number {
  return source.kind === 'pdf' ? source.bytes.byteLength : source.blob.size;
}

/** Frees sources for good; no page or undo step may still reference them. */
export async function releaseSources(ids: Iterable<SourceId>): Promise<void> {
  const released = [...ids].flatMap((id) => sources.get(id) ?? []);
  for (const source of released) sources.delete(source.id);
  await Promise.all(
    released.map((source) =>
      source.kind === 'pdf' ? source.pdf.loadingTask.destroy() : undefined,
    ),
  );
}
