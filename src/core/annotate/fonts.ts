import type { AnnotationFont } from '@/core/document/types';

/** CSS families for canvas and DOM rendering; the PDF embeds the same faces (pdf-fonts.ts). */
export const FONT_FAMILIES: Record<AnnotationFont, string> = {
  sans: '"Inter Variable", "Inter", sans-serif',
  serif: '"Lora", serif',
  hand: '"Caveat", cursive',
};

/** Line height as a multiple of the font size, shared by canvas, DOM and PDF. */
export const LINE_HEIGHT = 1.25;

export function cssFont(font: AnnotationFont, sizePx: number): string {
  return `${sizePx}px ${FONT_FAMILIES[font]}`;
}

/** Canvas text silently falls back to another font if the face is not loaded yet. */
export async function loadFonts(fonts: Iterable<AnnotationFont>): Promise<void> {
  if (typeof document === 'undefined') return;
  await Promise.all([...new Set(fonts)].map((font) => document.fonts.load(cssFont(font, 16))));
}
