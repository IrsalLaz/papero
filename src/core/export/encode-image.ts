import type { Size } from './layout';
import type { ImageFormat } from './settings';

const MIME_TYPES: Record<ImageFormat, string> = { jpeg: 'image/jpeg', png: 'image/png' };

export type EncodableSource = Blob | ImageBitmap | HTMLCanvasElement | OffscreenCanvas;

/**
 * Draws the source at exactly `pixels` on white paper and encodes it. Uses OffscreenCanvas, so it
 * works on the main thread and in workers.
 */
export async function encodeImage(
  source: EncodableSource,
  pixels: Size,
  format: ImageFormat,
  jpegQuality: number,
): Promise<Uint8Array> {
  const decoded =
    source instanceof Blob
      ? await createImageBitmap(source, {
          resizeWidth: pixels.width,
          resizeHeight: pixels.height,
          resizeQuality: 'high',
        })
      : null;

  const canvas = new OffscreenCanvas(pixels.width, pixels.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  // JPEG has no transparency, and a document should look like paper either way.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, pixels.width, pixels.height);
  context.imageSmoothingQuality = 'high';
  // Draws at the target size even where createImageBitmap ignored the resize options.
  context.drawImage(
    decoded ?? (source as Exclude<EncodableSource, Blob>),
    0,
    0,
    pixels.width,
    pixels.height,
  );
  decoded?.close();

  const blob = await canvas.convertToBlob({
    type: MIME_TYPES[format],
    quality: format === 'jpeg' ? jpegQuality : undefined,
  });
  return new Uint8Array(await blob.arrayBuffer());
}
