import type { Page } from '@playwright/test';
import { docxFile, expect, pdfFile, photoOfSheetFile, test, uploadFiles } from './fixtures';

const documents = (page: Page) => page.getByRole('main').getByRole('listitem');

async function openLibrary(page: Page) {
  await page.getByRole('button', { name: 'Dokumen saya' }).click();
  await expect(page.getByRole('heading', { name: /^Dokumen saya/ })).toBeVisible();
}

test('edits several documents in one session', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('laporan.pdf', ['Satu', 'Dua', 'Tiga'])]);
  await expect(page.getByText('Halaman 1 dari 3')).toBeVisible();
  await page.keyboard.press('Delete');
  await expect(page.getByText('Halaman 1 dari 2')).toBeVisible();
  await page.keyboard.press('f');

  // A new document starts over at the upload screen.
  await openLibrary(page);
  await page.getByRole('button', { name: 'Dokumen baru' }).click();
  await expect(
    page.getByRole('heading', { name: 'Scan. Rapikan. Tanda tangani. Beres.' }),
  ).toBeVisible();
  await uploadFiles(page, [photoOfSheetFile('ktp.png')]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
  // Nothing of the first document carries over: no open tool, no undo button for its page.
  await expect(page.getByRole('complementary', { name: 'Filter' })).toHaveCount(0);
  await expect(page.getByText('Halaman 1 dihapus')).toHaveCount(0);

  await openLibrary(page);
  await expect(documents(page)).toHaveCount(2);
  await expect(documents(page).nth(0)).toContainText('ktp.png');
  await expect(documents(page).nth(1)).toContainText('laporan.pdf');
  await expect(documents(page).nth(1)).toContainText('2 halaman');

  // Each document keeps its own undo history.
  await documents(page)
    .nth(1)
    .getByRole('button', { name: /^laporan\.pdf/ })
    .click();
  await expect(page.getByText('Halaman 1 dari 2')).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(page.getByText('Halaman 1 dari 3')).toBeVisible();
});

test('exports only the open document', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('satu.pdf', ['Satu'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
  await openLibrary(page);
  await page.getByRole('button', { name: 'Dokumen baru' }).click();
  await uploadFiles(page, [pdfFile('dua.pdf', ['A', 'B'])]);
  await expect(page.getByText('Halaman 1 dari 2')).toBeVisible();

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  await expect(dialog.getByLabel('Nama file')).toHaveValue('dua');
  await expect(dialog.getByText(/^2 halaman ·/)).toBeVisible({ timeout: 15_000 });
});

test('asks before deleting a document, then frees it', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('satu.pdf', ['Satu'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
  await openLibrary(page);

  await page.getByRole('button', { name: 'Hapus dokumen satu.pdf' }).click();
  const dialog = page.getByRole('dialog', { name: 'Hapus dokumen ini?' });
  await dialog.getByRole('button', { name: 'Batal' }).click();
  await expect(documents(page)).toHaveCount(1);

  await page.getByRole('button', { name: 'Hapus dokumen satu.pdf' }).click();
  await dialog.getByRole('button', { name: 'Hapus dokumen' }).click();
  // The last one is gone, so the app starts over.
  await expect(page.getByRole('button', { name: 'Pilih file' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dokumen saya' })).toHaveCount(0);
});

test('a Word file still converting ends up in its own document', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('laporan.pdf', ['Satu'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
  await uploadFiles(page, [docxFile('surat.docx', [['Halaman A'], ['Halaman B']])]);
  await openLibrary(page);
  await page.getByRole('button', { name: 'Dokumen baru' }).click();
  await uploadFiles(page, [pdfFile('lain.pdf', ['X'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible({ timeout: 15_000 });

  await openLibrary(page);
  await expect(documents(page).nth(1)).toContainText('3 halaman', { timeout: 15_000 });
  await expect(documents(page).nth(0)).toContainText('1 halaman');
});
