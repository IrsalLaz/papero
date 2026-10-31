import fontkit from '@cantoo/fontkit';
import {
  clip,
  degrees,
  endPath,
  PDFDocument,
  type PDFEmbeddedPage,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
} from '@cantoo/pdf-lib';
import { drawAnnotationsOnPdf, type PdfAnnotationResources } from '@/core/annotate/draw-pdf';
import type { AnnotationFont, SourceId } from '@/core/document/types';
import { embeddedPagePlacement, type Size } from './layout';
import type { PlannedPage } from './plan';

export interface PdfSourceData {
  bytes: ArrayBuffer;
  password?: string;
}

export interface BuildPdfInput {
  pages: readonly PlannedPage[];
  pdfSources: Readonly<Record<SourceId, PdfSourceData>>;
  /** JPEG bytes for every planned raster page, keyed by output page index. */
  rasters: Readonly<Record<number, Uint8Array>>;
  /** Font files for text annotations on vector pages. */
  fonts?: Partial<Record<AnnotationFont, Uint8Array>>;
  /** PNG bytes of image annotations on vector pages, by asset id. */
  images?: Readonly<Record<string, Uint8Array>>;
  title: string;
}

const APP_NAME = 'pdf-scan-like';

/**
 * Assembles the exported PDF. PDF pages stay vector: copied untouched when they already have the
 * output size, otherwise embedded and scaled. Free of DOM APIs so it runs in a Web Worker.
 */
export async function buildPdf(
  input: BuildPdfInput,
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  const output = await PDFDocument.create();
  output.setTitle(input.title);
  output.setCreator(APP_NAME);
  output.setProducer(APP_NAME);

  const openSource = memoize(async (sourceId: SourceId) => {
    const source = input.pdfSources[sourceId];
    if (!source) throw new Error(`Missing PDF source ${sourceId}`);
    return PDFDocument.load(source.bytes, { password: source.password, updateMetadata: false });
  });
  const copies = await copyUntouchedPages(output, input.pages, openSource);
  const annotationResources = await embedAnnotationResources(output, input);
  const embedPage = memoize(async (key: string) => {
    const [sourceId, pageIndex] = splitPageKey(key);
    const page = (await openSource(sourceId)).getPage(pageIndex);
    const box = page.getCropBox();
    const embedded = await output.embedPage(page, {
      left: box.x,
      bottom: box.y,
      right: box.x + box.width,
      top: box.y + box.height,
    });
    return { embedded, box, rotation: page.getRotation().angle };
  });

  for (const [index, planned] of input.pages.entries()) {
    const { content } = planned;

    if (content.kind === 'pdf-page' && planned.copyAsIs) {
      const copy = copies.get(index);
      if (!copy) throw new Error(`Page ${index} was not copied`);
      if (content.rotation !== 0) {
        copy.setRotation(degrees((copy.getRotation().angle + content.rotation) % 360));
      }
      output.addPage(copy);
    } else if (content.kind === 'pdf-page') {
      const { embedded, box, rotation } = await embedPage(
        pageKey(content.sourceId, content.pageIndex),
      );
      const page = output.addPage([planned.page.width, planned.page.height]);
      withClip(page, planned, () => {
        drawEmbedded(page, embedded, box, rotation + content.rotation, planned);
        drawAnnotationsOnPdf(page, content.annotations, planned.placement, annotationResources);
      });
    } else {
      const bytes = input.rasters[index];
      if (!bytes) throw new Error(`Missing raster for page ${index}`);
      const image = await output.embedJpg(bytes);
      const page = output.addPage([planned.page.width, planned.page.height]);
      withClip(page, planned, () => page.drawImage(image, planned.placement));
    }

    onProgress?.(index + 1, input.pages.length);
  }

  return output.save({ useObjectStreams: true });
}

/**
 * Copies untouched pages in as few copyPages calls as possible, so fonts and images shared between
 * pages of one source are written once. A page used twice (a duplicate) needs a second call:
 * one page object cannot appear twice in the page tree.
 */
async function copyUntouchedPages(
  output: PDFDocument,
  pages: readonly PlannedPage[],
  openSource: (sourceId: SourceId) => Promise<PDFDocument>,
): Promise<Map<number, PDFPage>> {
  const rounds = new Map<SourceId, Array<Array<{ outputIndex: number; pageIndex: number }>>>();
  for (const [outputIndex, planned] of pages.entries()) {
    if (planned.content.kind !== 'pdf-page' || !planned.copyAsIs) continue;
    const { sourceId, pageIndex } = planned.content;
    const sourceRounds = rounds.get(sourceId) ?? [];
    let round = sourceRounds.find((entries) => !entries.some((e) => e.pageIndex === pageIndex));
    if (!round) {
      round = [];
      sourceRounds.push(round);
    }
    round.push({ outputIndex, pageIndex });
    rounds.set(sourceId, sourceRounds);
  }

  const copies = new Map<number, PDFPage>();
  for (const [sourceId, sourceRounds] of rounds) {
    const source = await openSource(sourceId);
    for (const round of sourceRounds) {
      const copied = await output.copyPages(
        source,
        round.map((entry) => entry.pageIndex),
      );
      round.forEach((entry, i) => {
        const page = copied[i];
        if (page) copies.set(entry.outputIndex, page);
      });
    }
  }
  return copies;
}

/** Embeds only what the vector pages' annotations use: each font (subset) and image once. */
async function embedAnnotationResources(
  output: PDFDocument,
  input: BuildPdfInput,
): Promise<PdfAnnotationResources> {
  const resources: PdfAnnotationResources = { fonts: {}, images: {} };
  const used = input.pages.flatMap((planned) =>
    planned.content.kind === 'pdf-page' ? planned.content.annotations : [],
  );
  if (used.length === 0) return resources;

  output.registerFontkit(fontkit);
  for (const font of new Set(used.flatMap((a) => (a.kind === 'text' ? [a.font] : [])))) {
    const bytes = input.fonts?.[font];
    if (bytes) resources.fonts[font] = await output.embedFont(bytes, { subset: true });
  }
  const images: Record<string, Awaited<ReturnType<PDFDocument['embedPng']>>> = {};
  for (const assetId of new Set(used.flatMap((a) => (a.kind === 'image' ? [a.assetId] : [])))) {
    const bytes = input.images?.[assetId];
    if (bytes) images[assetId] = await output.embedPng(bytes);
  }
  return { ...resources, images };
}

/** Restricts drawing to the printable area when a fill layout makes the content overflow it. */
function withClip(page: PDFPage, planned: PlannedPage, draw: () => void): void {
  const area = planned.clip;
  if (!area) {
    draw();
    return;
  }
  page.pushOperators(
    pushGraphicsState(),
    rectangle(area.x, area.y, area.width, area.height),
    clip(),
    endPath(),
  );
  draw();
  page.pushOperators(popGraphicsState());
}

function drawEmbedded(
  page: PDFPage,
  embedded: PDFEmbeddedPage,
  box: Size,
  rotation: number,
  planned: PlannedPage,
): void {
  const placement = embeddedPagePlacement(box, rotation, planned.placement);
  page.drawPage(embedded, {
    x: placement.x,
    y: placement.y,
    xScale: placement.scale,
    yScale: placement.scale,
    rotate: degrees(placement.rotate),
  });
}

function pageKey(sourceId: SourceId, pageIndex: number): string {
  return `${pageIndex}:${sourceId}`;
}

function splitPageKey(key: string): [SourceId, number] {
  const separator = key.indexOf(':');
  return [key.slice(separator + 1), Number(key.slice(0, separator))];
}

function memoize<K, V>(load: (key: K) => Promise<V>): (key: K) => Promise<V> {
  const cache = new Map<K, Promise<V>>();
  return (key) => {
    let value = cache.get(key);
    if (!value) {
      value = load(key);
      cache.set(key, value);
    }
    return value;
  };
}
