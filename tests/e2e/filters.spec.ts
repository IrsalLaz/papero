import { readFile } from 'node:fs/promises';
import { PDFDocument } from '@cantoo/pdf-lib';
import type { Page } from '@playwright/test';
import { expect, pdfFile, photoOfSheetFile, resourceCount, test, uploadFiles } from './fixtures';

/** Share of preview pixels that are neither near-black nor near-white. */
async function midToneShare(page: Page): Promise<number> {
  return page
    .getByRole('img', { name: /^Pratinjau halaman/ })
    .first()
    .evaluate((canvas: HTMLCanvasElement) => {
      const context = canvas.getContext('2d');
      if (!context || canvas.width === 0) return 1;
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let mid = 0;
      for (let i = 0; i < data.length; i += 4) {
        const value = data[i] ?? 0;
        if (value > 10 && value < 245) mid++;
      }
      return mid / (data.length / 4);
    });
}

test('turns a photo into crisp black and white', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [photoOfSheetFile('tugas.png')]);
  await expect(page.getByRole('region', { name: 'Notifikasi' })).toContainText(
    'Foto dirapikan otomatis',
  );

  await page.keyboard.press('f');
  const panel = page.getByRole('complementary', { name: 'Filter' });
  await expect(panel.getByRole('radio', { name: 'Kertas' })).toBeChecked();
  await panel.getByText('Hitam-putih', { exact: true }).click();
  await expect(panel.getByRole('radio', { name: 'Hitam-putih' })).toBeChecked();

  // Smoothing along the downscaled edges allows a few grey pixels, nothing more.
  await expect.poll(() => midToneShare(page)).toBeLessThan(0.05);

  await page.keyboard.press('Control+z');
  await expect(panel.getByRole('radio', { name: 'Kertas' })).toBeChecked();
});

test('exports pages with the scan effect as images', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();

  await page.keyboard.press('s');
  await page.getByLabel('Intensitas').fill('60');
  await expect(page.getByRole('button', { name: 'Acak pola' })).toBeEnabled();

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  const button = dialog.getByRole('button', { name: 'Unduh' });
  // An A4 page at 200 dpi through the scan effect is slow while other tests run in parallel.
  await expect(button).toBeEnabled({ timeout: 30_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const [pdfPage] = (await PDFDocument.load(await readFile(await download.path()))).getPages();
  if (!pdfPage) throw new Error('no page');

  expect(resourceCount(pdfPage, 'XObject')).toBe(1);
  expect(resourceCount(pdfPage, 'Font')).toBe(0);
});
