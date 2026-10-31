import type { Page } from '@playwright/test';
import { expect, pdfFile, test, uploadFiles } from './fixtures';

/** PRD F15: exporting 20 pages takes at most 10 seconds on a mid-range laptop. */
const BUDGET_MS = 10_000;
const PAGES = Array.from({ length: 20 }, (_, i) => `Halaman nomor ${i + 1}`);

// Runs in the 'performance' project, after every other test, so the timing has the CPU to itself.
test.describe.configure({ mode: 'serial' });

async function timeExport(page: Page): Promise<number> {
  const started = Date.now();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const button = page.getByRole('dialog', { name: 'Export dokumen' }).getByRole('button', {
    name: 'Unduh',
  });
  await expect(button).toBeEnabled({ timeout: 60_000 });
  const elapsed = Date.now() - started;
  await Promise.all([page.waitForEvent('download'), button.click()]);
  return elapsed;
}

test('exports 20 untouched PDF pages within budget', async ({ page }, info) => {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('laporan.pdf', PAGES)]);
  await expect(page.getByText('20 halaman', { exact: true })).toBeVisible();

  const elapsed = await timeExport(page);
  info.annotations.push({ type: 'export 20 vector pages', description: `${elapsed} ms` });
  expect(elapsed).toBeLessThan(BUDGET_MS);
});

test('exports 20 filtered pages (all rasterized at 200 dpi) within budget', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await page.goto('/');
  await uploadFiles(page, [pdfFile('laporan.pdf', PAGES)]);
  await expect(page.getByText('20 halaman', { exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Alat' })
    .getByRole('button', { name: 'Filter' })
    .click();
  await page.getByText('Kertas', { exact: true }).first().click();
  await page.getByRole('button', { name: 'Terapkan ke semua halaman' }).click();

  const elapsed = await timeExport(page);
  info.annotations.push({ type: 'export 20 raster pages', description: `${elapsed} ms` });
  expect(elapsed).toBeLessThan(BUDGET_MS);
});
