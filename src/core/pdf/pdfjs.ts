import type * as PdfJs from 'pdfjs-dist';

let pdfjsPromise: Promise<typeof PdfJs> | null = null;

/** pdf.js is large, so it is only fetched the first time a PDF is opened. */
export function loadPdfJs(): Promise<typeof PdfJs> {
  pdfjsPromise ??= Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  });
  return pdfjsPromise;
}

/** The script pdf.js starts a worker from for every PDF it opens. */
export async function pdfWorkerUrl(): Promise<string> {
  return (await loadPdfJs()).GlobalWorkerOptions.workerSrc;
}

const assetBase = `${import.meta.env.BASE_URL}pdfjs/`;

/** Served from our own origin; see the pdfjsAssets plugin in vite.config.ts. */
export const PDFJS_ASSET_OPTIONS = {
  cMapUrl: `${assetBase}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${assetBase}standard_fonts/`,
  wasmUrl: `${assetBase}wasm/`,
  iccUrl: `${assetBase}iccs/`,
} as const;
