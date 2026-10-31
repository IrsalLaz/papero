import type { PDFDocumentProxy } from 'pdfjs-dist';

/**
 * Renders one PDF page on white paper, `width` pixels wide. pdf.js lives on the main thread, so
 * this does too. Call `releaseCanvas` once the pixels have been used.
 */
export async function renderPdfPage(
  pdf: PDFDocumentProxy,
  pageIndex: number,
  width: number,
): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(pageIndex + 1);
  try {
    const scale = width / page.getViewport({ scale: 1 }).width;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport, background: 'white' }).promise;
    return canvas;
  } finally {
    page.cleanup();
  }
}

/** Shrinking the canvas frees its backing store now instead of at garbage collection. */
export function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}
