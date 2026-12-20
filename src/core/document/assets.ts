import { createId } from '@/lib/id';

/** An image used by annotations (a signature, a stamp). PNG, transparency allowed. */
export interface ImageAsset {
  id: string;
  png: Blob;
  width: number;
  height: number;
  /** The uploaded photo before its background was removed, so the cut-out can be redone. */
  original?: Blob;
  threshold?: number;
}

const assets = new Map<string, ImageAsset>();
const decoded = new Map<string, Promise<ImageBitmap>>();

/** Like page sources, assets stay out of the undoable store so history entries stay small. */
export async function registerAsset(
  png: Blob,
  origin: Pick<ImageAsset, 'original' | 'threshold'> = {},
): Promise<ImageAsset> {
  const bitmap = await createImageBitmap(png);
  const asset = { id: createId(), png, width: bitmap.width, height: bitmap.height, ...origin };
  assets.set(asset.id, asset);
  decoded.set(asset.id, Promise.resolve(bitmap));
  return asset;
}

export function getAsset(id: string): ImageAsset | undefined {
  return assets.get(id);
}

/** The decoded image, created once and shared by every render. */
export function assetBitmap(id: string): Promise<ImageBitmap> | undefined {
  const asset = assets.get(id);
  if (!asset) return undefined;
  let bitmap = decoded.get(id);
  if (!bitmap) {
    bitmap = createImageBitmap(asset.png);
    decoded.set(id, bitmap);
  }
  return bitmap;
}

const urls = new Map<string, string>();

/** An object URL for showing the asset in the DOM, created once per asset. */
export function assetUrl(id: string): string | undefined {
  const asset = assets.get(id);
  if (!asset) return undefined;
  let url = urls.get(id);
  if (!url) {
    url = URL.createObjectURL(asset.png);
    urls.set(id, url);
  }
  return url;
}

/** Frees images for good; no annotation or undo step may still reference them. */
export function releaseAssets(ids: Iterable<string>): void {
  for (const id of ids) {
    const url = urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
    decoded.get(id)?.then(
      (bitmap) => bitmap.close(),
      () => {},
    );
    decoded.delete(id);
    assets.delete(id);
  }
}
