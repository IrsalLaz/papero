import type { Page } from '@playwright/test';
import { expect, pdfFile, test, uploadFiles } from './fixtures';

/**
 * WCAG 2.2 AA checks without axe-core (MPL-2.0, outside AGENTS §1.3): accessible names, text
 * contrast and the 44 px touch targets of AGENTS §9.
 */

/** Controls the accessibility tree shows without a name, e.g. `- button [disabled]`. */
async function unnamedControls(page: Page): Promise<string[]> {
  const snapshot = await page.locator('body').ariaSnapshot();
  return snapshot
    .split('\n')
    .filter((line) =>
      /^\s*- (button|link|textbox|combobox|slider|radio|checkbox|spinbutton)(\s*\[.*\])?:?\s*$/.test(
        line,
      ),
    );
}

/** Visible text below the WCAG AA contrast ratio against the background behind it. */
async function lowContrastText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return ['no canvas'];
    // The canvas turns any CSS colour (oklch included) into sRGB.
    const rgba = (color: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const luminance = ([r, g, b]: number[]) => {
      const channel = (v = 0) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const background = (element: Element): number[] => {
      for (let el: Element | null = element; el; el = el.parentElement) {
        const [r, g, b, a] = rgba(getComputedStyle(el).backgroundColor);
        if (a > 0.9) return [r, g, b];
      }
      return [255, 255, 255];
    };

    const problems: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!element || !node.textContent?.trim()) continue;
      if (element.closest('[disabled], [aria-disabled="true"], .sr-only, svg')) continue;
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      if (style.visibility === 'hidden' || box.width === 0 || box.height === 0) continue;
      let opacity = 1;
      for (let el: Element | null = element; el; el = el.parentElement) {
        opacity *= Number(getComputedStyle(el).opacity);
      }
      const [r, g, b, a] = rgba(style.color);
      const behind = background(element);
      const alpha = a * opacity;
      const text = [r, g, b].map((v, i) => v * alpha + (behind[i] ?? 255) * (1 - alpha));
      const [hi, lo] = [luminance(text), luminance(behind)].sort((x, y) => y - x);
      const ratio = ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
      const size = Number.parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5)) {
        problems.push(`${ratio.toFixed(2)} "${node.textContent.trim().slice(0, 40)}"`);
      }
    }
    return problems;
  });
}

/** Visible controls smaller than 44 × 44 CSS px. */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const controls = document.querySelectorAll<HTMLElement>(
      'button, a[href], select, input:not([type="hidden"]):not(.sr-only), [role="slider"], label:has(> input.sr-only)',
    );
    for (const input of controls) {
      // A control wrapped in its label is tapped anywhere on the label.
      const control = (input.matches('input') && input.closest('label')) || input;
      const box = control.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || getComputedStyle(control).visibility === 'hidden')
        continue;
      if (control.closest('[aria-hidden="true"]')) continue;
      // Sliders are wide; only their height is a target concern.
      const isSlider = control instanceof HTMLInputElement && control.type === 'range';
      if (box.height < 44 || (!isSlider && box.width < 44)) {
        const name =
          control.getAttribute('aria-label') ?? control.textContent?.trim() ?? control.tagName;
        problems.push(`${Math.round(box.width)}×${Math.round(box.height)} ${name.slice(0, 40)}`);
      }
    }
    return problems;
  });
}

async function audit(page: Page, where: string, { targets }: { targets: boolean }) {
  expect(await unnamedControls(page), `${where}: controls without a name`).toEqual([]);
  expect(await lowContrastText(page), `${where}: text contrast`).toEqual([]);
  if (targets) expect(await smallTargets(page), `${where}: touch targets`).toEqual([]);
}

test('every screen names its controls and meets contrast and target sizes', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  const targets = info.project.name === 'mobile';
  await page.goto('/');
  await audit(page, 'start', { targets });

  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat pernyataan', 'Lampiran'])]);
  await expect(page.getByText('Halaman 1 dari 2')).toBeVisible();
  await audit(page, 'editor', { targets });

  const tools = page.getByRole('navigation', { name: 'Alat' });
  for (const tool of [
    'Potong',
    'Perspektif',
    'Putar',
    'Filter',
    'Efek scan',
    'Anotasi',
    'Tanda tangan',
  ]) {
    await tools.getByRole('button', { name: tool }).click();
    await expect(page.getByRole('complementary', { name: tool })).toBeVisible();
    await audit(page, tool, { targets });
  }
  await page.getByRole('button', { name: 'Selesai' }).click();

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Export dokumen' })).toBeVisible();
  await audit(page, 'export', { targets });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Dokumen saya' }).click();
  await expect(page.getByRole('heading', { name: /^Dokumen saya/ })).toBeVisible();
  await audit(page, 'documents', { targets });
  await page.getByRole('button', { name: 'Hapus dokumen surat.pdf' }).click();
  await expect(page.getByRole('dialog', { name: 'Hapus dokumen ini?' })).toBeVisible();
  await audit(page, 'delete document', { targets });
});

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  // The file picker opens from the keyboard. Listen first: intercepting the picker takes a moment.
  const picker = page.waitForEvent('filechooser');
  await page.keyboard.press('Tab');
  let focused = page.locator(':focus');
  for (let i = 0; i < 6 && !(await focused.textContent())?.includes('Pilih file'); i++) {
    await page.keyboard.press('Tab');
    focused = page.locator(':focus');
  }
  await expect(focused).toHaveText(/Pilih file/);
  await page.keyboard.press('Enter');
  const chooser = await picker;
  await chooser.setFiles([pdfFile('surat.pdf', ['Satu', 'Dua'])]);
  await expect(page.getByText('Halaman 1 dari 2')).toBeVisible();

  // Focus is always visible.
  await page.keyboard.press('Tab');
  const outline = await page.locator(':focus').evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe('none');

  // Tools open and close by shortcut; pages move with PageDown and undo with Ctrl+Z.
  await page.locator('body').press('r');
  await expect(page.getByRole('complementary', { name: 'Putar' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('complementary', { name: 'Putar' })).toHaveCount(0);
  await page.keyboard.press('PageDown');
  await expect(page.getByText('Halaman 2 dari 2')).toBeVisible();

  // Export by keyboard: Ctrl+S opens the dialog, Escape closes it.
  await page.keyboard.press('Control+s');
  await expect(page.getByRole('dialog', { name: 'Export dokumen' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Export dokumen' })).toHaveCount(0);
});

test('dark mode keeps text contrast', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  expect(await lowContrastText(page), 'start').toEqual([]);

  await uploadFiles(page, [pdfFile('surat.pdf', ['Surat pernyataan'])]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
  const tools = page.getByRole('navigation', { name: 'Alat' });
  for (const tool of ['Potong', 'Filter', 'Anotasi', 'Tanda tangan']) {
    await tools.getByRole('button', { name: tool }).click();
    await expect(page.getByRole('complementary', { name: tool })).toBeVisible();
    expect(await lowContrastText(page), tool).toEqual([]);
  }
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Export dokumen' })).toBeVisible();
  expect(await lowContrastText(page), 'export').toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Dokumen saya' }).click();
  await page.getByRole('button', { name: 'Hapus dokumen surat.pdf' }).click();
  expect(await lowContrastText(page), 'documents').toEqual([]);
});
