import { readFile } from 'node:fs/promises';
import { PDFDocument } from '@cantoo/pdf-lib';
import type { Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import {
  encryptedPdfFile,
  expect,
  pdfFile,
  pngFile,
  resourceCount,
  test,
  uploadFiles,
} from './fixtures';

async function openExport(page: Page) {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Waits for the background build, clicks Download and returns the file. */
async function download(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  const button = dialog.getByRole('button', { name: 'Unduh' });
  await expect(button).toBeEnabled({ timeout: 15_000 });
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const path = await file.path();
  return { name: file.suggestedFilename(), bytes: await readFile(path) };
}

function roundedSizes(pdf: PDFDocument) {
  return pdf.getPages().map((p) => {
    const { width, height } = p.getSize();
    return [Math.round(width), Math.round(height)];
  });
}

test('exports an A4 PDF that keeps text pages as vectors', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('tugas.pdf', ['Satu', 'Dua']), pngFile('foto.png')]);
  await expect(page.getByText('Halaman 1 dari 3')).toBeVisible();

  const dialog = await openExport(page);
  await expect(dialog.getByLabel('Ukuran kertas')).toHaveValue('a4');
  await expect(dialog.getByRole('status')).toContainText('3 halaman ·');

  const file = await download(page);
  expect(file.name).toBe('tugas.pdf');
  await expect(page.getByText('tugas.pdf tersimpan di folder unduhan.')).toBeVisible();

  const pdf = await PDFDocument.load(file.bytes);
  expect(roundedSizes(pdf)).toEqual([
    [595, 842],
    [595, 842],
    [595, 842],
  ]);
  const [text, , photo] = pdf.getPages();
  if (!text || !photo) throw new Error('missing pages');
  expect(resourceCount(text, 'Font')).toBe(1);
  expect(resourceCount(text, 'XObject')).toBe(0);
  expect(resourceCount(photo, 'XObject')).toBe(1);
});

test('exports pages as JPG files in a ZIP', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('bab.pdf', ['Satu', 'Dua']), pngFile('foto.png')]);
  await expect(page.getByText('Halaman 1 dari 3')).toBeVisible();

  const dialog = await openExport(page);
  // Users click the visible label; the radio itself is visually hidden.
  await dialog.getByText('Gambar', { exact: true }).click();
  await expect(dialog.getByRole('radio', { name: 'Gambar' })).toBeChecked();
  await expect(dialog.getByText('.zip')).toBeVisible();

  const file = await download(page);
  expect(file.name).toBe('bab.zip');
  const entries = unzipSync(new Uint8Array(file.bytes));
  expect(Object.keys(entries)).toEqual(['bab-01.jpg', 'bab-02.jpg', 'bab-03.jpg']);
  for (const bytes of Object.values(entries)) expect([...bytes.slice(0, 2)]).toEqual([0xff, 0xd8]);
});

test('remembers the chosen paper size', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pngFile('ktp.png')]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();

  const dialog = await openExport(page);
  await dialog.getByLabel('Ukuran kertas').selectOption('f4');
  await dialog.getByRole('button', { name: 'Batal' }).click();
  await expect(dialog).toBeHidden();

  // Ctrl+S opens the export dialog too.
  await page.keyboard.press('Control+s');
  await expect(dialog.getByLabel('Ukuran kertas')).toHaveValue('f4');

  const pdf = await PDFDocument.load((await download(page)).bytes);
  expect(roundedSizes(pdf)).toEqual([[609, 935]]);
});

test('opens a password-protected PDF and exports it', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [await encryptedPdfFile('kontrak.pdf', 'rahasia')]);

  const prompt = page.getByRole('dialog', { name: 'PDF ini dilindungi kata sandi' });
  await expect(prompt).toContainText('kontrak.pdf');
  await prompt.getByLabel('Kata sandi').fill('salah');
  await prompt.getByRole('button', { name: 'Buka' }).click();
  await expect(prompt.getByText('Kata sandi salah. Coba lagi.')).toBeVisible();
  await prompt.getByLabel('Kata sandi').fill('rahasia');
  await prompt.getByRole('button', { name: 'Buka' }).click();
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();

  const dialog = await openExport(page);
  await expect(dialog.getByText(/tidak dikunci kata sandi/)).toBeVisible();
  const pdf = await PDFDocument.load((await download(page)).bytes);
  expect(pdf.isEncrypted).toBe(false);
  expect(pdf.getPageCount()).toBe(1);
});
