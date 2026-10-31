import { readFile } from 'node:fs/promises';
import { PDFDocument } from '@cantoo/pdf-lib';
import type { Page } from '@playwright/test';
import { expect, pdfFile, photoOfSheetFile, resourceCount, test, uploadFiles } from './fixtures';

/** Width ÷ height of the page as shown in the editor. */
async function previewAspect(page: Page): Promise<number> {
  const preview = page.getByRole('img', { name: /^Pratinjau halaman/ }).first();
  const box = await preview.boundingBox();
  if (!box) throw new Error('preview not visible');
  return box.width / box.height;
}

async function exportPdf(page: Page, paper: string): Promise<PDFDocument> {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  await dialog.getByLabel('Ukuran kertas').selectOption(paper);
  const button = dialog.getByRole('button', { name: 'Unduh' });
  await expect(button).toBeEnabled({ timeout: 15_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return PDFDocument.load(await readFile(await download.path()));
}

test('crops a photographed sheet automatically, with undo', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [photoOfSheetFile('tugas.png')]);

  const notifications = page.getByRole('region', { name: 'Notifikasi' });
  await expect(notifications).toContainText('Tepi kertas dirapikan otomatis pada 1 foto.');
  // The sheet is about 370 × 570 px inside a 600 × 800 photo.
  await expect.poll(() => previewAspect(page)).toBeCloseTo(370 / 570, 1);

  await notifications.getByRole('button', { name: 'Urungkan' }).click();
  await expect.poll(() => previewAspect(page)).toBeCloseTo(600 / 800, 2);
});

test('detects the sheet again from the perspective tool', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [photoOfSheetFile('tugas.png')]);
  await expect(page.getByRole('region', { name: 'Notifikasi' })).toContainText('dirapikan');

  await page.getByRole('button', { name: 'Perspektif' }).click();
  await page.getByRole('button', { name: 'Hapus perspektif' }).click();
  await expect(page.getByRole('button', { name: 'Hapus perspektif' })).toBeDisabled();
  await page.getByRole('button', { name: 'Deteksi tepi otomatis' }).click();
  await expect(page.getByRole('button', { name: 'Hapus perspektif' })).toBeEnabled();

  await page.keyboard.press('Escape');
  await expect.poll(() => previewAspect(page)).toBeCloseTo(370 / 570, 1);
});

test('rotates a PDF page and keeps it vector in the export', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();

  await page.keyboard.press('r');
  await page.getByRole('button', { name: 'Putar kanan' }).click();
  await expect.poll(() => previewAspect(page)).toBeGreaterThan(1);

  const [pdfPage] = (await exportPdf(page, 'original')).getPages();
  if (!pdfPage) throw new Error('no page');
  expect(pdfPage.getRotation().angle).toBe(90);
  expect(resourceCount(pdfPage, 'Font')).toBe(1);
  expect(resourceCount(pdfPage, 'XObject')).toBe(0);
});

test('crops to a square and exports the cropped size', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();

  await page.getByRole('button', { name: 'Potong' }).click();
  await page.getByText('1:1', { exact: true }).click();
  await page.getByRole('button', { name: 'Selesai' }).click();
  await expect.poll(() => previewAspect(page)).toBeCloseTo(1, 2);

  const [pdfPage] = (await exportPdf(page, 'original')).getPages();
  const size = pdfPage?.getSize();
  expect(Math.round(size?.width ?? 0)).toBe(595);
  expect(Math.round(size?.height ?? 0)).toBe(595);
});

test('nudges a crop corner with the keyboard as one undo step', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();

  await page.keyboard.press('c');
  const reset = page.getByRole('button', { name: 'Hapus potongan' });
  await expect(reset).toBeDisabled();

  await page.getByRole('button', { name: 'Sudut kiri atas' }).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowRight');
  await expect(reset).toBeEnabled();

  await page.keyboard.press('Control+z');
  await expect(reset).toBeDisabled();
});
