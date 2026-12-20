import type { Page } from '@playwright/test';
import { expect, pdfFile, photoOfSheetFile, test, uploadFiles } from './fixtures';

/** Width ÷ height of the page as shown in the editor. */
async function previewAspect(page: Page): Promise<number> {
  const box = await page.getByRole('img', { name: /^Pratinjau halaman/ }).boundingBox();
  if (!box) throw new Error('preview not visible');
  return box.width / box.height;
}

test('compares a photo before and after its automatic clean-up', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [photoOfSheetFile('tugas.png')]);
  const before = page.getByRole('button', { name: 'Sebelum', exact: true });
  const after = page.getByRole('button', { name: 'Sesudah', exact: true });
  await expect(after).toHaveAttribute('aria-pressed', 'true');
  await expect(before).toBeEnabled();
  await expect.poll(() => previewAspect(page)).toBeCloseTo(370 / 570, 1);

  // "Before" is the whole photo as uploaded, not the automatic crop.
  await before.click();
  await expect(before).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => previewAspect(page)).toBeCloseTo(600 / 800, 2);

  await page.keyboard.press('b');
  await expect(after).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => previewAspect(page)).toBeCloseTo(370 / 570, 1);

  // The toggle is not an edit: undo takes back the clean-up, not the comparison.
  await before.click();
  await page.keyboard.press('Control+z');
  await expect(before).toBeDisabled();
  await expect.poll(() => previewAspect(page)).toBeCloseTo(600 / 800, 2);
});

test('shows the result again as soon as the page is edited', async ({ page }) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat'])]);
  const before = page.getByRole('button', { name: 'Sebelum', exact: true });
  // Nothing to compare on a page without edits.
  await expect(before).toBeDisabled();

  await page.keyboard.press('r');
  await page.getByRole('button', { name: 'Putar kanan' }).click();
  await before.click();
  await expect.poll(() => previewAspect(page)).toBeLessThan(1);
  await page.getByRole('button', { name: 'Putar kanan' }).click();
  await expect(page.getByRole('button', { name: 'Sesudah', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Putar kanan' }).click();
  await expect.poll(() => previewAspect(page)).toBeGreaterThan(1);

  // The crop tool works on the uncropped page, so comparing is off there.
  await page.keyboard.press('c');
  await expect(before).toBeDisabled();
});
