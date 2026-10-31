import { opaqueBounds, removeBackground } from '@/core/image/remove-background';

/** Signatures never need more pixels than this on a page. */
const MAX_SIDE = 1200;
export const DEFAULT_THRESHOLD = 215;

/**
 * Turns a photo or drawing of a signature into a transparent PNG cropped to the ink, or null if
 * nothing dark enough remains.
 */
export async function cutOutSignature(source: Blob, threshold: number): Promise<Blob | null> {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const pixels = context.getImageData(0, 0, width, height);
  removeBackground(pixels, threshold);
  const bounds = opaqueBounds(pixels);
  if (!bounds) return null;

  // A little room around the ink so strokes are not clipped at the edges.
  const pad = Math.round(Math.max(width, height) * 0.02);
  const x = Math.max(0, bounds.x - pad);
  const y = Math.max(0, bounds.y - pad);
  const right = Math.min(width, bounds.x + bounds.width + pad);
  const bottom = Math.min(height, bounds.y + bounds.height + pad);
  const out = new OffscreenCanvas(right - x, bottom - y);
  out.getContext('2d')?.putImageData(pixels, -x, -y, x, y, right - x, bottom - y);
  return out.convertToBlob({ type: 'image/png' });
}
