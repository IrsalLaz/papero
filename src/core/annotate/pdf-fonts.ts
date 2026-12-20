import caveat from '@fontsource/caveat/files/caveat-latin-400-normal.woff?url';
import inter from '@fontsource/inter/files/inter-latin-400-normal.woff?url';
import lora from '@fontsource/lora/files/lora-latin-400-normal.woff?url';
import type { AnnotationFont } from '@/core/document/types';

/**
 * Static faces matching FONT_FAMILIES, embedded (subset) into exported PDFs. WOFF, not WOFF2:
 * fontkit fails to subset WOFF2 ("Offset is outside the bounds of the DataView"). The Latin set
 * covers Indonesian and English text, punctuation and common symbols such as € and quotes.
 */
export const PDF_FONT_URLS: Record<AnnotationFont, string> = {
  sans: inter,
  serif: lora,
  hand: caveat,
};

/** Fetches the font files the given annotations need, from our own origin. */
export async function loadPdfFonts(
  fonts: Iterable<AnnotationFont>,
): Promise<Partial<Record<AnnotationFont, Uint8Array>>> {
  const result: Partial<Record<AnnotationFont, Uint8Array>> = {};
  for (const font of new Set(fonts)) {
    const response = await fetch(PDF_FONT_URLS[font]);
    if (!response.ok) throw new Error(`Font ${font} could not be loaded`);
    result[font] = new Uint8Array(await response.arrayBuffer());
  }
  return result;
}
