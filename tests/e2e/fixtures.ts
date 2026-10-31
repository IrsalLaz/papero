import { crc32, deflateSync } from 'node:zlib';
import { PDFDict, PDFDocument, PDFName, StandardFonts } from '@cantoo/pdf-lib';
import { test as base, expect, type Page } from '@playwright/test';
import { strToU8, zipSync } from 'fflate';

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
  // Each scanline starts with filter type 0 (none).
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) row.set(rgb, 1 + x * 3);
  return encodePng(width, height, Buffer.concat(Array.from({ length: height }, () => row)));
}

/** Wraps raw RGB scanlines (each prefixed with filter byte 0) in a PNG file. */
function encodePng(width: number, height: number, scanlines: Buffer): Buffer {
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

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(scanlines)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * A photo-like PNG: a light sheet of paper, photographed at an angle, on a dark table.
 * Corners are clockwise from top-left, in pixels of a 600 × 800 image.
 */
export const SHEET_CORNERS: [number, number][] = [
  [120, 100],
  [480, 130],
  [460, 700],
  [100, 670],
];

export function photoOfSheetFile(name: string) {
  const width = 600;
  const height = 800;
  const inside = (x: number, y: number) =>
    SHEET_CORNERS.every((a, i) => {
      const b = SHEET_CORNERS[(i + 1) % 4] as [number, number];
      return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0;
    });
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = inside(x + 0.5, y + 0.5) ? (y % 30 < 4 && x % 60 < 45 ? 50 : 235) : 60;
      raw.fill(value, y * (width * 3 + 1) + 1 + x * 3, y * (width * 3 + 1) + 4 + x * 3);
    }
  }
  return { name, mimeType: 'image/png', buffer: encodePng(width, height, raw) };
}

/** A photographed signature: a dark wavy stroke on slightly grey paper, 400 × 160 px. */
export function signatureImageFile(name: string) {
  const width = 400;
  const height = 160;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const curve = 80 + Math.sin(x / 25) * 40;
      const value = x > 30 && x < 370 && Math.abs(y - curve) < 4 ? 25 : 238;
      raw.fill(value, y * (width * 3 + 1) + 1 + x * 3, y * (width * 3 + 1) + 4 + x * 3);
    }
  }
  return { name, mimeType: 'image/png', buffer: encodePng(width, height, raw) };
}

const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/**
 * A minimal Letter-size .docx. Each entry of `pages` is a list of paragraphs; pages are
 * separated by explicit page breaks.
 */
export function docxFile(name: string, pages: string[][]) {
  const paragraph = (text: string) =>
    `<w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
  const pageBreak = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  const body = pages.map((lines) => lines.map(paragraph).join('')).join(pageBreak);
  const files = {
    '[Content_Types].xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>',
    '_rels/.rels':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
    'word/document.xml':
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body +
      '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>' +
      '<w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>' +
      '</w:sectPr></w:body></w:document>',
  };
  const zip = zipSync(
    Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(xml)])),
  );
  return { name, mimeType: DOCX_TYPE, buffer: Buffer.from(zip) };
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
