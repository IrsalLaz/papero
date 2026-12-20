import { loadFonts } from '@/core/annotate/fonts';
import { PDF_FONT_URLS } from '@/core/annotate/pdf-fonts';
import { PDF_EXPORT_WORKER_URL } from '@/core/export/export-pdf';
import { pdfWorkerUrl } from '@/core/pdf/pdfjs';
import { IMAGE_WORKER_URL } from '@/core/pipeline/image-worker';

/** Long enough for the opened file to render first. */
const START_DELAY_MS = 2000;
const RETRY_DELAYS_MS = [10_000, 60_000];

let started = false;

/**
 * Downloads everything the app normally fetches on first use. Deploying a new version deletes the
 * old files from the server, so a tab that was already open could no longer export, and reloading
 * it would lose the user's documents. The host serves these files as immutable (public/_headers),
 * so once downloaded they keep coming from the browser cache.
 *
 * Meant for when the first document opens: visitors without one have nothing to lose and should
 * not pay for the download.
 */
export function preloadModules(): void {
  if (started) return;
  started = true;
  setTimeout(() => void preload(RETRY_DELAYS_MS), START_DELAY_MS);
}

async function preload(retryDelays: readonly number[]): Promise<void> {
  const results = await Promise.allSettled([
    cacheFile(PDF_EXPORT_WORKER_URL),
    cacheFile(IMAGE_WORKER_URL),
    pdfWorkerUrl().then(cacheFile),
    import('docx-preview'),
    loadFonts(['sans', 'serif', 'hand']),
    ...Object.values(PDF_FONT_URLS).map(cacheFile),
  ]);
  const failed = results.some((result) => result.status === 'rejected');
  const [delay, ...later] = retryDelays;
  // Probably a lost connection. Without a retry left, modules still load on first use as before.
  if (failed && delay !== undefined) setTimeout(() => void preload(later), delay);
}

async function cacheFile(url: string): Promise<void> {
  const response = await fetch(url, { priority: 'low' });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  // Browsers only keep responses that were read to the end.
  await response.arrayBuffer();
}
