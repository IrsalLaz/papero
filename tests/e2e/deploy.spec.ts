import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { test as base, docxFile, expect, pdfFile, photoOfSheetFile, uploadFiles } from './fixtures';

/**
 * Serves the production build the way Cloudflare does, with the rules of the real `_headers`
 * file. Vite's preview server revalidates every file, and intercepting requests turns the
 * browser cache off, so neither can show what happens to a tab when a new version is deployed.
 */
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
};

interface HeaderRule {
  path: string;
  headers: [string, string][];
}

async function readHeaderRules(): Promise<HeaderRule[]> {
  const rules: HeaderRule[] = [];
  for (const line of (await readFile('dist/_headers', 'utf8')).split(/\r?\n/)) {
    if (line.trim() === '' || line.startsWith('#')) continue;
    if (line.startsWith('/')) {
      rules.push({ path: line.trim(), headers: [] });
    } else {
      const colon = line.indexOf(':');
      rules.at(-1)?.headers.push([line.slice(0, colon).trim(), line.slice(colon + 1).trim()]);
    }
  }
  return rules;
}

interface Host {
  url: string;
  /** Replaces the build by a newer one: none of the old hashed files exist any more. */
  deployNewVersion: () => void;
  /** Paths requested after the new version went live. */
  missed: string[];
}

const test = base.extend<{ host: Host }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured argument
  host: async ({}, use) => {
    const rules = await readHeaderRules();
    const missed: string[] = [];
    let replaced = false;
    const server: Server = createServer(async (request, response) => {
      const path = normalize(new URL(request.url ?? '/', 'http://host').pathname).replace(
        /\\/g,
        '/',
      );
      if (replaced && path.startsWith('/assets/')) {
        missed.push(path);
        response.writeHead(404).end();
        return;
      }
      try {
        const body = await readFile(join('dist', path === '/' ? 'index.html' : path));
        response.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        response.setHeader(
          'Content-Type',
          TYPES[path === '/' ? '.html' : extname(path)] ?? 'application/octet-stream',
        );
        for (const rule of rules) {
          if (!path.startsWith(rule.path.replace('*', ''))) continue;
          for (const [name, value] of rule.headers) response.setHeader(name, value);
        }
        response.end(body);
      } catch {
        response.writeHead(404).end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
    await use({
      url: `http://localhost:${(server.address() as AddressInfo).port}`,
      deployNewVersion: () => {
        replaced = true;
      },
      missed,
    });
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  },
  baseURL: async ({ host }, use) => use(host.url),
});

test('an open tab keeps working after a new version is deployed', async ({ page, host }) => {
  const finished: string[] = [];
  page.on('requestfinished', (request) => finished.push(new URL(request.url()).pathname));
  await page.goto('/');
  await uploadFiles(page, [photoOfSheetFile('tugas.png')]);
  await expect(page.getByText('Halaman 1 dari 1')).toBeVisible();
  // Nothing else asks for these yet: no PDF or Word file was opened and nothing was exported.
  for (const name of ['pdf-export.worker', 'pdf.worker', 'docx-preview', 'caveat', 'lora']) {
    await expect
      .poll(() => finished.some((path) => path.includes(name)), { message: name, timeout: 20_000 })
      .toBe(true);
  }
  await page.waitForLoadState('networkidle');
  host.deployNewVersion();

  await uploadFiles(page, [
    pdfFile('surat.pdf', ['Surat']),
    docxFile('undangan.docx', [['Undangan rapat']]),
  ]);
  await expect(page.getByText('3 halaman', { exact: true })).toBeVisible({ timeout: 15_000 });

  // A text annotation on the PDF page needs a font file in the export.
  await page.keyboard.press('PageDown');
  await page.keyboard.press('t');
  await page.getByRole('button', { name: 'Teks', exact: true }).click();
  const box = await page.getByRole('img', { name: /^Pratinjau halaman/ }).boundingBox();
  if (!box) throw new Error('page not visible');
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5);
  await page.keyboard.type('Setuju');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  await expect(dialog.getByText(/^3 halaman ·/)).toBeVisible({ timeout: 20_000 });
  expect(host.missed).toEqual([]);
});

test('visitors who open nothing do not download the heavy modules', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(request.url()));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Pilih file' })).toBeVisible();
  await page.waitForTimeout(3000);
  expect(requested.filter((url) => /worker|docx-preview|\/pdf-/.test(url))).toEqual([]);
});

test('the host headers forbid framing and keep hashed files', async ({ page, request }) => {
  const document = await page.goto('/');
  expect(document?.headers()).toMatchObject({
    'content-security-policy': "frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'cache-control': 'public, max-age=0, must-revalidate',
  });
  const script = await page.locator('script[src^="/assets/"]').getAttribute('src');
  const asset = await request.get(script ?? '');
  expect(asset.headers()['cache-control']).toContain('immutable');
});
