import { readFile } from 'node:fs/promises';
import { PDFDocument } from '@cantoo/pdf-lib';
import { docxFile, expect, test, uploadFiles } from './fixtures';

const longPage = Array.from({ length: 80 }, (_, i) => `Baris lampiran nomor ${i + 1}`);

test('converts a Word file into pages that keep the Letter size', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [
    docxFile('lamaran.docx', [['Surat lamaran kerja', 'Dengan hormat,'], longPage]),
  ]);

  // The explicit break gives two pages; the long second page overflows into a third.
  await expect(page.getByText('3 halaman', { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/dibuka sebagai pratinjau konversi/)).toBeVisible();
  // Word pages are documents, so photo auto-cropping leaves them alone.
  await expect(page.getByText(/Foto dirapikan otomatis/)).toHaveCount(0);

  // The text was really drawn: the first page has dark pixels.
  const preview = page.getByRole('img', { name: 'Pratinjau halaman 1' });
  await expect
    .poll(() =>
      preview.evaluate((canvas: HTMLCanvasElement) => {
        const ctx = canvas.getContext('2d');
        if (!ctx) return 0;
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let dark = 0;
        for (let i = 0; i < data.length; i += 4) if ((data[i] ?? 255) < 160) dark++;
        return dark;
      }),
    )
    .toBeGreaterThan(20);

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  await dialog.getByLabel('Ukuran kertas').selectOption('original');
  const button = dialog.getByRole('button', { name: 'Unduh' });
  await expect(button).toBeEnabled({ timeout: 15_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const pdf = await PDFDocument.load(await readFile(await download.path()));

  expect(pdf.getPageCount()).toBe(3);
  for (const pdfPage of pdf.getPages()) {
    expect(pdfPage.getWidth()).toBeCloseTo(612, 0);
    expect(pdfPage.getHeight()).toBeCloseTo(792, 0);
  }
});

test('explains HEIC photos the browser cannot open', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari decodes HEIC itself');
  await page.goto('/');
  await uploadFiles(page, [
    { name: 'IMG_0001.HEIC', mimeType: 'image/heic', buffer: Buffer.from('not really heic') },
  ]);

  await expect(page.getByText(/belum bisa membuka foto HEIC seperti IMG_0001\.HEIC/)).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Scan. Rapikan. Tanda tangani. Beres.' }),
  ).toBeVisible();
});
