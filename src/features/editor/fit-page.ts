import type { ElementSize } from '@/hooks/use-element-size';

/** Largest size with the page's aspect ratio that fits inside the box, or null if nothing fits. */
export function fitPage(page: ElementSize, box: ElementSize): ElementSize | null {
  if (page.width <= 0 || page.height <= 0 || box.width <= 0 || box.height <= 0) return null;
  const scale = Math.min(box.width / page.width, box.height / page.height);
  const width = Math.floor(page.width * scale);
  const height = Math.floor(page.height * scale);
  return width > 0 && height > 0 ? { width, height } : null;
}
