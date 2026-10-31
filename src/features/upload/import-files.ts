import { createPage } from '@/core/document/edits';
import { type LoadedSource, registerSource } from '@/core/document/sources';
import type { Page } from '@/core/document/types';
import { readImageSize } from '@/core/image/read-image-size';
import {
  openPdf,
  PasswordCancelledError,
  type PasswordReason,
  readPageSizes,
} from '@/core/pdf/open-pdf';
import { createId } from '@/lib/id';
import { classifyFile, LARGE_DOCUMENT_PAGES, LARGE_FILE_BYTES } from './classify-file';

export type ImportIssue =
  | { kind: 'unsupported'; fileName: string }
  | { kind: 'docx-later'; fileName: string }
  | { kind: 'heic-later'; fileName: string }
  | { kind: 'large-file'; fileName: string }
  | { kind: 'unreadable'; fileName: string }
  | { kind: 'password-cancelled'; fileName: string }
  | { kind: 'large-document'; pageCount: number };

export interface ImportResult {
  pages: Page[];
  issues: ImportIssue[];
}

export interface ImportOptions {
  /** Pages already in the document, to decide whether this import crosses the size warning. */
  existingPageCount: number;
  requestPassword: (fileName: string, reason: PasswordReason) => Promise<string | null>;
}

/** Seams for tests; production uses the real pdf.js and image decoders. */
export interface ImportDeps {
  openPdf: typeof openPdf;
  readPageSizes: typeof readPageSizes;
  readImageSize: typeof readImageSize;
  registerSource: (source: LoadedSource) => void;
}

const defaultDeps: ImportDeps = { openPdf, readPageSizes, readImageSize, registerSource };

/** Turns picked or dropped files into pages, in file order, collecting issues instead of throwing. */
export async function importFiles(
  files: readonly File[],
  options: ImportOptions,
  deps: ImportDeps = defaultDeps,
): Promise<ImportResult> {
  const pages: Page[] = [];
  const issues: ImportIssue[] = [];

  // Sequential on purpose: keeps page order stable and memory flat for large batches.
  for (const file of files) {
    const fileName = file.name;
    const kind = classifyFile(file);

    if (kind === 'unsupported') {
      issues.push({ kind: 'unsupported', fileName });
      continue;
    }
    if (kind === 'docx') {
      issues.push({ kind: 'docx-later', fileName });
      continue;
    }
    if (kind === 'heic') {
      issues.push({ kind: 'heic-later', fileName });
      continue;
    }
    if (file.size > LARGE_FILE_BYTES) issues.push({ kind: 'large-file', fileName });

    try {
      if (kind === 'pdf') {
        pages.push(...(await importPdf(file, options, deps)));
      } else {
        pages.push(await importImage(file, deps));
      }
    } catch (error) {
      issues.push(
        error instanceof PasswordCancelledError
          ? { kind: 'password-cancelled', fileName }
          : { kind: 'unreadable', fileName },
      );
    }
  }

  const total = options.existingPageCount + pages.length;
  if (options.existingPageCount <= LARGE_DOCUMENT_PAGES && total > LARGE_DOCUMENT_PAGES) {
    issues.push({ kind: 'large-document', pageCount: total });
  }

  return { pages, issues };
}

async function importPdf(file: File, options: ImportOptions, deps: ImportDeps): Promise<Page[]> {
  const bytes = await file.arrayBuffer();
  const { pdf, password } = await deps.openPdf(bytes, (reason) =>
    options.requestPassword(file.name, reason),
  );
  const sizes = await deps.readPageSizes(pdf);
  const sourceId = createId();
  deps.registerSource({ kind: 'pdf', id: sourceId, name: file.name, bytes, pdf, password });
  return sizes.map((size, pageIndex) =>
    createPage({ kind: 'pdf', sourceId, pageIndex, width: size.width, height: size.height }),
  );
}

async function importImage(file: File, deps: ImportDeps): Promise<Page> {
  const size = await deps.readImageSize(file);
  const sourceId = createId();
  deps.registerSource({ kind: 'image', id: sourceId, name: file.name, blob: file });
  return createPage({ kind: 'image', sourceId, width: size.width, height: size.height });
}
