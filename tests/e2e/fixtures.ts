import { crc32, deflateSync } from 'node:zlib';
import { PDFDict, PDFDocument, PDFName, StandardFonts } from '@cantoo/pdf-lib';
import { test as base, expect, type Page } from '@playwright/test';

/** Builds a small, valid PDF with one line of text per page. ASCII only, so offsets equal lengths. */
export function makePdf(pageTexts: string[]): Buffer {
  const objects: string[] = [];
  const pageIds = pageTexts.map((_, index) => 4 + index * 2);

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageTexts.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  pageTexts.forEach((text, index) => {
    const pageId = 4 + index * 2;
    const stream = `BT /F1 32 Tf 72 720 Td (${text}) Tj ET`;
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ` +
      `/Resources << /Font << /F1 3 0 R >> >> /Contents ${pageId + 1} 0 R >>`;
    objects[pageId + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

/** Builds a solid-color RGB PNG. */
export function makePng(width: number, height: number, rgb: [number, number, number]): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // color type: RGB

  // Each scanline starts with filter type 0 (none).
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) row.set(rgb, 1 + x * 3);
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function pdfFile(name: string, pageTexts: string[]) {
  return { name, mimeType: 'application/pdf', buffer: makePdf(pageTexts) };
}

/** An A4 PDF encrypted with AES-256 that only opens with `password`. */
export async function encryptedPdfFile(name: string, password: string) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage([595.28, 841.89]).drawText('Kontrak rahasia', { x: 72, y: 720, font, size: 24 });
  doc.encrypt({ userPassword: password, ownerPassword: password });
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) };
}

/** Number of entries in a page's Font or XObject resources (pdf-lib always writes both). */
export function resourceCount(
  page: ReturnType<PDFDocument['getPage']>,
  kind: 'Font' | 'XObject',
): number {
  return page.node.Resources()?.lookupMaybe(PDFName.of(kind), PDFDict)?.keys().length ?? 0;
}

export function pngFile(name: string) {
  return { name, mimeType: 'image/png', buffer: makePng(300, 400, [236, 232, 220]) };
}

/**
 * Every test fails on console errors (including Content Security Policy violations) and on any
 * request that is not a plain GET to our own origin: user files must never leave the browser.
 */
export const test = base.extend<{ guard: undefined }>({
  guard: [
    async ({ page, baseURL }, use) => {
      const errors: string[] = [];
      const requests: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('request', (request) => {
        const url = request.url();
        if (url.startsWith('data:') || url.startsWith('blob:')) return;
        requests.push(`${request.method()} ${url}`);
      });

      await use(undefined);

      expect(errors, 'console errors').toEqual([]);
      const foreign = requests.filter((entry) => !entry.startsWith(`GET ${baseURL}/`));
      expect(foreign, 'requests leaving the app origin').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export async function uploadFiles(page: Page, files: Parameters<Page['setInputFiles']>[1]) {
  await page.locator('input[type="file"]').first().setInputFiles(files);
}
