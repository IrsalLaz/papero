import type { Locator, Page } from '@playwright/test';
import { expect, pdfFile, test, uploadFiles } from './fixtures';

async function open(page: Page): Promise<Locator> {
  await page.goto('/');
  await uploadFiles(page, [pdfFile('surat.pdf', ['Satu', 'Dua'])]);
  await expect(page.getByText('Halaman 1 dari 2')).toBeVisible();
  return page.getByRole('img', { name: /^Pratinjau halaman/ });
}

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('not visible');
  return box;
}

const bitmapWidth = (canvas: Locator) =>
  canvas.evaluate((element) => (element as HTMLCanvasElement).width);

/** Two fingers moving apart (or together) around a point, through Chrome's own touch pipeline. */
async function pinch(page: Page, centre: { x: number; y: number }, from: number, to: number) {
  const client = await page.context().newCDPSession(page);
  const points = (half: number) => [
    { x: centre.x - half, y: centre.y, id: 1 },
    { x: centre.x + half, y: centre.y, id: 2 },
  ];
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: object[]) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: touchPoints as never });
  // One finger lands first, as with real hands.
  await send('touchStart', points(from).slice(0, 1));
  await send('touchStart', points(from));
  for (let step = 1; step <= 8; step++) {
    await send('touchMove', points(from + ((to - from) * step) / 8));
  }
  await send('touchEnd', []);
}

test('zooms with buttons and keys, and renders the zoomed page sharply', async ({ page }) => {
  const preview = await open(page);
  const fit = await boxOf(preview);
  const fitBitmap = await bitmapWidth(preview);

  await page.getByRole('button', { name: 'Perbesar' }).click();
  await expect(page.getByRole('button', { name: /^Zoom 125%/ })).toBeVisible();
  for (let i = 0; i < 3; i++) await page.keyboard.press('+');
  await expect(page.getByRole('button', { name: /^Zoom 300%/ })).toBeVisible();
  expect((await boxOf(preview)).width).toBeCloseTo(fit.width * 3, 0);
  await expect.poll(() => bitmapWidth(preview)).toBeGreaterThan(fitBitmap * 1.5);

  // The next page opens at the same zoom, from its top.
  await page.keyboard.press('PageDown');
  await expect(page.getByText('Halaman 2 dari 2')).toBeVisible();
  expect((await boxOf(preview)).width).toBeCloseTo(fit.width * 3, 0);

  await page.keyboard.press('-');
  await expect(page.getByRole('button', { name: /^Zoom 200%/ })).toBeVisible();
  await page.keyboard.press('0');
  await expect(page.getByRole('button', { name: 'Perkecil' })).toBeDisabled();
  expect((await boxOf(preview)).width).toBeCloseTo(fit.width, 0);
});

test('keeps the spot under the cursor in place with Ctrl+scroll', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'no wheel on phones');
  const preview = await open(page);
  const before = await boxOf(preview);
  const cursor = { x: before.x + before.width * 0.3, y: before.y + before.height * 0.6 };
  await page.mouse.move(cursor.x, cursor.y);
  await page.keyboard.down('Control');
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');

  await expect.poll(async () => (await boxOf(preview)).width).toBeGreaterThan(before.width * 2);
  const after = await boxOf(preview);
  // Sideways the page has barely outgrown the view, so there is little to scroll yet.
  expect((cursor.y - after.y) / after.height).toBeCloseTo(0.6, 1);

  // Plain scrolling pans.
  await page.mouse.wheel(0, 120);
  await expect.poll(async () => (await boxOf(preview)).y).toBeCloseTo(after.y - 120, 0);
});

test('places annotations correctly on a zoomed page', async ({ page }) => {
  const preview = await open(page);
  await page
    .getByRole('navigation', { name: 'Alat' })
    .getByRole('button', { name: 'Anotasi' })
    .click();
  await page.getByRole('button', { name: 'Whiteout' }).click();
  await page.getByRole('button', { name: 'Perbesar' }).click();
  await page.getByRole('button', { name: 'Perbesar' }).click();
  await expect(page.getByRole('button', { name: /^Zoom 150%/ })).toBeVisible();

  const zoomed = await boxOf(preview);
  const view = await boxOf(page.getByRole('region', { name: 'Area halaman yang diperbesar' }));
  const start = { x: view.x + view.width * 0.4, y: view.y + view.height * 0.5 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y + 40, { steps: 4 });
  await page.mouse.up();
  const share = { x: (start.x - zoomed.x) / zoomed.width, y: (start.y - zoomed.y) / zoomed.height };

  await page.keyboard.press('0');
  await expect(page.getByRole('button', { name: /^Zoom 100%/ })).toBeVisible();
  // Both boxes in one go: the tool panel grows once something is selected, which moves the page.
  const shares = () =>
    page.evaluate(() => {
      const fit = document.querySelector('main canvas[role="img"]')?.getBoundingClientRect();
      const box = document.querySelector('button[data-annotation-id]')?.getBoundingClientRect();
      if (!fit || !box) throw new Error('not visible');
      return [
        (box.x - fit.x) / fit.width,
        (box.y - fit.y) / fit.height,
        box.width / fit.width,
      ] as const;
    });
  const [x, y, width] = await shares();
  expect(x).toBeCloseTo(share.x, 2);
  expect(y).toBeCloseTo(share.y, 2);
  expect(width).toBeCloseTo(60 / zoomed.width, 2);
});

test('pinching zooms the page and never leaves a pen stroke behind', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'touch screens only');
  const preview = await open(page);
  const fit = await boxOf(preview);
  const centre = { x: fit.x + fit.width / 2, y: fit.y + fit.height / 2 };
  await pinch(page, centre, 40, 80);
  await expect.poll(async () => (await boxOf(preview)).width / fit.width).toBeCloseTo(2, 1);
  // Only the page zooms, not the whole app.
  expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);

  await page
    .getByRole('navigation', { name: 'Alat' })
    .getByRole('button', { name: 'Anotasi' })
    .click();
  await page.getByRole('button', { name: 'Pena' }).click();
  const area = await boxOf(page.getByRole('region', { name: 'Area halaman yang diperbesar' }));
  await pinch(page, { x: area.x + area.width / 2, y: area.y + area.height / 2 }, 80, 60);
  await expect(page.locator('[data-annotation-id]')).toHaveCount(0);

  // Nor in the history: the import is the only step to undo.
  await page.keyboard.press('Control+z');
  await expect(page.getByRole('button', { name: 'Pilih file' })).toBeVisible();
});
