import { degrees, PDFDocument, type PDFEmbeddedPage, type PDFPage } from '@cantoo/pdf-lib';
import type { SourceId } from '@/core/document/types';
import { embeddedPagePlacement, type Size } from './layout';
import type { PlannedPage } from './plan';

export interface PdfSourceData {
  bytes: ArrayBuffer;
  password?: string;
}

export interface EncodedImage {
  bytes: Uint8Array;
  type: 'jpeg' | 'png';
}

/** Resamples an image source to the planned pixel size and encodes it. */
export type EncodeImage = (sourceId: SourceId, pixels: Size) => Promise<EncodedImage>;

export interface BuildPdfInput {
  pages: readonly PlannedPage[];
  pdfSources: Readonly<Record<SourceId, PdfSourceData>>;
  title: string;
}

const APP_NAME = 'pdf-scan-like';

/**
 * Assembles the exported PDF. PDF pages stay vector: copied untouched when they already have the
 * output size, otherwise embedded and scaled. Free of DOM APIs so it runs in a Web Worker.
 */
export async function buildPdf(
  input: BuildPdfInput,
  encodeImage: EncodeImage,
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
      output.addPage(copy);
    } else if (content.kind === 'pdf-page') {
      const { embedded, box, rotation } = await embedPage(
        pageKey(content.sourceId, content.pageIndex),
      );
      drawEmbedded(
        output.addPage([planned.page.width, planned.page.height]),
        embedded,
        box,
        rotation,
        planned,
      );
    } else {
      const image = await encodeImage(content.sourceId, content.pixels);
      const embedded =
        image.type === 'jpeg'
          ? await output.embedJpg(image.bytes)
          : await output.embedPng(image.bytes);
      output
        .addPage([planned.page.width, planned.page.height])
        .drawImage(embedded, planned.placement);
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
