/**
 * Turns an HEIC/HEIF photo into a JPEG with the browser's own decoder (Safari has one).
 * Throws where the browser cannot read HEIC; libheif would cover those, but it is LGPL-3.0.
 */
export async function decodeHeic(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.drawImage(bitmap, 0, 0);
    return await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  } finally {
    bitmap.close();
  }
}
