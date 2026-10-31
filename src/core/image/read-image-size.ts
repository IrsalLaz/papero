export interface ImageSize {
  width: number;
  height: number;
}

/** Decodes the image once to learn its size; EXIF orientation is applied by the browser. */
export async function readImageSize(blob: Blob): Promise<ImageSize> {
  const bitmap = await createImageBitmap(blob);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}
