import type { Locator, Page } from '@playwright/test';
import { expect, pdfFile, test, uploadFiles } from './fixtures';

async function openThreePages(page: Page): Promise<Locator> {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('bab.pdf', ['Satu', 'Dua', 'Tiga'])]);
  const thumbnails = page
    .getByRole('navigation', { name: 'Daftar halaman' })
    .getByRole('button', { name: /^Halaman \d+$/ });
  await expect(thumbnails).toHaveCount(3);
  return thumbnails;
}

test('duplicates and deletes pages from the page menu, with undo', async ({ page }) => {
  const thumbnails = await openThreePages(page);

  await page.getByRole('button', { name: 'Menu halaman 1' }).click();
  await page.getByRole('menuitem', { name: /Gandakan halaman/ }).click();
  await expect(thumbnails).toHaveCount(4);
  await expect(page.getByText('Halaman 2 dari 4')).toBeVisible();

  await page.getByRole('button', { name: 'Menu halaman 2' }).click();
  await page.getByRole('menuitem', { name: /Hapus halaman/ }).click();
  await expect(thumbnails).toHaveCount(3);

  const notifications = page.getByRole('region', { name: 'Notifikasi' });
  await expect(notifications).toContainText('Halaman 2 dihapus');
  await notifications.getByRole('button', { name: 'Urungkan' }).click();
  await expect(thumbnails).toHaveCount(4);
});

test('deletes a page straight from its thumbnail, with undo', async ({ page }, info) => {
  const thumbnails = await openThreePages(page);

  // Touch screens only show the button on the selected page; a mouse reveals it on any page.
  if (info.project.name === 'mobile') await thumbnails.nth(1).click();
  else await thumbnails.nth(1).hover();
  await page.getByRole('button', { name: 'Hapus halaman 2' }).click();
  await expect(thumbnails).toHaveCount(2);

  const notifications = page.getByRole('region', { name: 'Notifikasi' });
  await expect(notifications).toContainText('Halaman 2 dihapus');
  await notifications.getByRole('button', { name: 'Urungkan' }).click();
  await expect(thumbnails).toHaveCount(3);
});

test('reorders pages by dragging a thumbnail', async ({ page }) => {
  const thumbnails = await openThreePages(page);
  await thumbnails.nth(2).click();
  await expect(page.getByText('Halaman 3 dari 3')).toBeVisible();

  const from = await thumbnails.nth(2).boundingBox();
  const to = await thumbnails.nth(0).boundingBox();
  if (!from || !to) throw new Error('thumbnails are not visible');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();

  // The selection follows the dragged page, which is now first.
  await expect(page.getByText('Halaman 1 dari 3')).toBeVisible();
});

test('navigates, moves and removes pages with the keyboard', async ({ page }) => {
  await openThreePages(page);

  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  await expect(page.getByText('Halaman 3 dari 3')).toBeVisible();

  await page.keyboard.press('Alt+ArrowUp');
  await expect(page.getByText('Halaman 2 dari 3')).toBeVisible();

  await page.keyboard.press('Delete');
  await expect(page.getByText('Halaman 2 dari 2')).toBeVisible();

  await page.keyboard.press('Control+z');
  await expect(page.getByText('Halaman 2 dari 3')).toBeVisible();
});

test('returns to the start screen when the last page is deleted', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('satu.pdf', ['Satu'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();

  await page.keyboard.press('Delete');
  await expect(
    page.getByRole('heading', { name: 'Scan. Rapikan. Tanda tangani. Beres.' }),
  ).toBeVisible();
});
