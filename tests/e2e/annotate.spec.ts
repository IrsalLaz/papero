import { readFile } from 'node:fs/promises';
import { PDFDocument } from '@cantoo/pdf-lib';
import type { Page } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  expect,
  pdfFile,
  pngFile,
  resourceCount,
  signatureImageFile,
  test,
  uploadFiles,
} from './fixtures';

async function openPdf(page: Page) {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat pernyataan'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
}

/** Clicks the page at a point given in shares of its width and height. */
async function pageBox(page: Page) {
  const box = await page.getByRole('img', { name: 'Pratinjau halaman 1' }).boundingBox();
  if (!box) throw new Error('page not visible');
  return {
    at: (x: number, y: number) => ({ x: box.x + box.width * x, y: box.y + box.height * y }),
  };
}

async function exportOriginalPdf(page: Page): Promise<Buffer> {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  await dialog.getByLabel('Ukuran kertas').selectOption('original');
  const button = dialog.getByRole('button', { name: 'Unduh' });
  await expect(button).toBeEnabled({ timeout: 15_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return readFile(await download.path());
}

test('types text and draws ink that export as real PDF text and paths', async ({ page }) => {
  await openPdf(page);
  await page.keyboard.press('t');
  const sheet = await pageBox(page);

  await page.getByRole('button', { name: 'Teks', exact: true }).click();
  const textAt = sheet.at(0.2, 0.5);
  await page.mouse.click(textAt.x, textAt.y);
  await page.keyboard.type('Disetujui, Budi');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Teks: Disetujui, Budi' })).toBeVisible();

  await page.getByRole('button', { name: 'Pena', exact: true }).click();
  const start = sheet.at(0.2, 0.6);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    const point = sheet.at(0.2 + i * 0.04, 0.6 + (i % 2) * 0.02);
    await page.mouse.move(point.x, point.y);
  }
  await page.mouse.up();
  await expect(page.getByLabel('Coretan pena')).toBeAttached();

  const bytes = await exportOriginalPdf(page);
  const [pdfPage] = (await PDFDocument.load(bytes)).getPages();
  if (!pdfPage) throw new Error('no page');
  // The original page as a vector form and the annotation font: nothing was rasterized.
  expect(resourceCount(pdfPage, 'XObject')).toBe(1);
  expect(resourceCount(pdfPage, 'Font')).toBe(1);

  const pdf = await getDocument({ data: new Uint8Array(bytes) }).promise;
  const text = (await (await pdf.getPage(1)).getTextContent()).items
    .map((item) => ('str' in item ? item.str : ''))
    .join(' ');
  expect(text).toContain('Surat pernyataan');
  expect(text).toContain('Disetujui, Budi');
});

test('Delete removes the selected annotation, not the page', async ({ page }) => {
  await openPdf(page);
  await page.keyboard.press('t');
  const sheet = await pageBox(page);
  await page.getByRole('button', { name: 'Teks', exact: true }).click();
  const at = sheet.at(0.3, 0.4);
  await page.mouse.click(at.x, at.y);
  await page.keyboard.type('Catatan');
  await page.keyboard.press('Escape');

  const note = page.getByRole('button', { name: 'Teks: Catatan' });
  await note.click();
  await page.keyboard.press('Delete');
  await expect(note).toHaveCount(0);
  await expect(page.getByText('1 halaman', { exact: true })).toBeVisible();

  await page.keyboard.press('Control+z');
  await expect(note).toBeVisible();
});

test('whiteout takes the colour of the paper around it', async ({ page }) => {
  await page.goto('/');
  // A beige "photo" without a detectable sheet, so it is not cropped or filtered.
  await uploadFiles(page, [pngFile('kertas.png')]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
  await page.keyboard.press('t');
  const sheet = await pageBox(page);

  await page.getByRole('button', { name: 'Whiteout', exact: true }).click();
  const from = sheet.at(0.2, 0.2);
  const to = sheet.at(0.6, 0.3);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();

  const whiteout = page
    .getByRole('application', { name: 'Area anotasi halaman' })
    .getByRole('button', { name: 'Whiteout', exact: true });
  await expect(whiteout).toHaveCSS('background-color', 'rgb(236, 232, 220)');
});

test('places an uploaded signature and keeps it on the device', async ({ page }) => {
  await openPdf(page);
  await page.keyboard.press('g');
  await page
    .locator('input[type="file"][accept^="image/png"]')
    .setInputFiles(signatureImageFile('ttd.png'));
  const signature = page.getByRole('button', { name: 'Gambar', exact: true });
  await expect(signature).toBeVisible();
  await expect(page.getByLabel('Hapus latar')).toBeVisible();

  await page.getByRole('button', { name: 'Simpan untuk dipakai lagi' }).click();
  await expect(page.getByText('Tersimpan di perangkat ini (1/5)')).toBeVisible();

  // After a reload the saved signature is still offered.
  await page.reload();
  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat pernyataan'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
  await page.keyboard.press('g');
  await page.getByRole('button', { name: 'Sisipkan tanda tangan tersimpan 1' }).click();
  await expect(signature).toBeVisible();

  const [pdfPage] = (await PDFDocument.load(await exportOriginalPdf(page))).getPages();
  if (!pdfPage) throw new Error('no page');
  // The original page as a form plus the signature image.
  expect(resourceCount(pdfPage, 'XObject')).toBe(2);
});
