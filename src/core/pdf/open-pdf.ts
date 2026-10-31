import type { PDFDocumentProxy } from 'pdfjs-dist';
import { loadPdfJs, PDFJS_ASSET_OPTIONS } from './pdfjs';

export type PasswordReason = 'required' | 'incorrect';

/** Resolves with the password the user typed, or null when they cancel. */
export type RequestPassword = (reason: PasswordReason) => Promise<string | null>;

export class PasswordCancelledError extends Error {
  constructor() {
    super('The user cancelled the password prompt');
    this.name = 'PasswordCancelledError';
  }
}

export interface PageSize {
  width: number;
  height: number;
}

export interface OpenedPdf {
  pdf: PDFDocumentProxy;
  /** The password that opened the file, kept in memory so export can decrypt it too. */
  password?: string;
}

/** Opens a PDF, asking for a password as many times as needed until it opens or the user gives up. */
export async function openPdf(
  bytes: ArrayBuffer,
  requestPassword: RequestPassword,
): Promise<OpenedPdf> {
  const pdfjs = await loadPdfJs();
  let password: string | undefined;

  for (;;) {
    // pdf.js may transfer the buffer to its worker; keep the caller's copy intact for export.
    const task = pdfjs.getDocument({
      data: new Uint8Array(bytes.slice(0)),
      password,
      ...PDFJS_ASSET_OPTIONS,
    });
    try {
      return { pdf: await task.promise, password };
    } catch (error) {
      if (!(error instanceof pdfjs.PasswordException)) throw error;
      const reason: PasswordReason =
        error.code === pdfjs.PasswordResponses.INCORRECT_PASSWORD ? 'incorrect' : 'required';
      const answer = await requestPassword(reason);
      if (answer === null) throw new PasswordCancelledError();
      password = answer;
    }
  }
}

/** Page sizes in PDF points, with each page's own /Rotate already applied. */
export async function readPageSizes(pdf: PDFDocumentProxy): Promise<PageSize[]> {
  const sizes: PageSize[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const { width, height } = page.getViewport({ scale: 1 });
    sizes.push({ width, height });
    page.cleanup();
  }
  return sizes;
}
