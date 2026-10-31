import { createPage } from '@/core/document/edits';
import { type LoadedSource, registerSource } from '@/core/document/sources';
import type { Page } from '@/core/document/types';
import { renderDocx } from '@/core/docx/render-docx';
import { decodeHeic } from '@/core/image/decode-heic';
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
  | { kind: 'docx-converted'; fileName: string }
  | { kind: 'heic-unsupported'; fileName: string }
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
  /** Called as each page of a converted Word file is ready; conversion takes a while. */
  onConvertProgress?: (fileName: string, pageNumber: number) => void;
}

/** Seams for tests; production uses the real pdf.js and image decoders. */
export interface ImportDeps {
  openPdf: typeof openPdf;
  readPageSizes: typeof readPageSizes;
  readImageSize: typeof readImageSize;
  renderDocx: typeof renderDocx;
  decodeHeic: typeof decodeHeic;
  registerSource: (source: LoadedSource) => void;
}

const defaultDeps: ImportDeps = {
  openPdf,
  readPageSizes,
  readImageSize,
  renderDocx,
  decodeHeic,
  registerSource,
};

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
    if (file.size > LARGE_FILE_BYTES) issues.push({ kind: 'large-file', fileName });

    try {
      if (kind === 'pdf') {
        pages.push(...(await importPdf(file, options, deps)));
      } else if (kind === 'docx') {
        pages.push(...(await importDocx(file, options, deps)));
        issues.push({ kind: 'docx-converted', fileName });
      } else if (kind === 'heic') {
        const jpeg = await deps.decodeHeic(file).catch(() => null);
        if (!jpeg) {
          issues.push({ kind: 'heic-unsupported', fileName });
          continue;
        }
        pages.push(await importImage(fileName, jpeg, deps));
      } else {
        pages.push(await importImage(fileName, file, deps));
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

async function importDocx(file: File, options: ImportOptions, deps: ImportDeps): Promise<Page[]> {
  const rendered = await deps.renderDocx(file, (pageNumber) =>
    options.onConvertProgress?.(file.name, pageNumber),
  );
  if (rendered.length === 0) throw new Error('no pages in document');
  return rendered.map(({ png, width, height, widthPt }) => {
    const sourceId = createId();
    deps.registerSource({ kind: 'image', id: sourceId, name: file.name, blob: png });
    const dpi = (width / widthPt) * 72;
    return createPage({ kind: 'image', sourceId, width, height, dpi });
  });
}

async function importImage(name: string, blob: Blob, deps: ImportDeps): Promise<Page> {
  const size = await deps.readImageSize(blob);
  const sourceId = createId();
  deps.registerSource({ kind: 'image', id: sourceId, name, blob });
  return createPage({ kind: 'image', sourceId, width: size.width, height: size.height });
}
