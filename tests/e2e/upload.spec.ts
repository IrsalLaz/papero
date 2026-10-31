import { expect, pdfFile, pngFile, test, uploadFiles } from './fixtures';

test('imports a PDF and an image as pages', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Rapikan dokumen tanpa mengunggahnya' }),
  ).toBeVisible();

  await uploadFiles(page, [
    pdfFile('tugas.pdf', ['Halaman satu', 'Halaman dua']),
    pngFile('foto.png'),
  ]);

  const thumbnails = page
    .getByRole('navigation', { name: 'Daftar halaman' })
    .getByRole('button', { name: /^Halaman \d+$/ });
  await expect(thumbnails).toHaveCount(3);
  await expect(page.getByText('Halaman 1 dari 3')).toBeVisible();

  // The selected page is actually drawn, not just laid out.
  const preview = page.getByRole('img', { name: 'Pratinjau halaman 1' });
  await expect
    .poll(() => preview.evaluate((canvas: HTMLCanvasElement) => canvas.width))
    .toBeGreaterThan(200);

  await thumbnails.nth(2).click();
  await expect(page.getByText('Halaman 3 dari 3')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Pratinjau halaman 3' })).toBeVisible();
});

test('explains files it cannot open', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [
    { name: 'data.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('PK') },
    {
      name: 'rusak.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from('PK'),
    },
  ]);

  await expect(page.getByText('data.xlsx tidak didukung', { exact: false })).toBeVisible();
  await expect(page.getByText('rusak.docx tidak bisa dibuka', { exact: false })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Rapikan dokumen tanpa mengunggahnya' }),
  ).toBeVisible();
});

test('switches the interface to English', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(
    page.getByRole('heading', { name: 'Tidy up documents without uploading them' }),
  ).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
