import type { Request } from '@playwright/test';
import { docxFile, expect, pdfFile, photoOfSheetFile, test, uploadFiles } from './fixtures';

/** Distinctive strings that only exist in the user's files. */
const SECRET = 'Rahasia7f3kQ';
const FILE_STEM = 'nik-3174-7f3kq';

/**
 * PRD §7 and AGENTS §1.2: no file content, file name or metadata may reach the network. The guard
 * fixture already rejects foreign or non-GET requests; this goes further and inspects every
 * request made while a document is open, through every feature that touches it.
 */
test('no request carries the file name or content through a full session', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const requests: Request[] = [];
  page.on('request', (request) => requests.push(request));

  await uploadFiles(page, [
    pdfFile(`${FILE_STEM}.pdf`, [`${SECRET} halaman satu`]),
    docxFile(`${FILE_STEM}.docx`, [[`${SECRET} di Word`]]),
    photoOfSheetFile(`${FILE_STEM}.png`),
  ]);
  await expect(page.getByText('3 halaman', { exact: true })).toBeVisible({ timeout: 15_000 });

  // Filter, scan effect and a text annotation carrying the secret.
  const tools = page.getByRole('navigation', { name: 'Alat' });
  await tools.getByRole('button', { name: 'Filter' }).click();
  await page.getByText('Kertas', { exact: true }).first().click();
  await tools.getByRole('button', { name: 'Efek scan' }).click();
  await page.getByLabel('Intensitas').fill('40');
  await tools.getByRole('button', { name: 'Anotasi' }).click();
  await page.getByRole('button', { name: 'Teks', exact: true }).click();
  const box = await page.getByRole('img', { name: /Pratinjau halaman/ }).boundingBox();
  if (!box) throw new Error('page not visible');
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.keyboard.type(SECRET);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // Export to PDF, then to images.
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Export dokumen' });
  const download = dialog.getByRole('button', { name: 'Unduh' });
  await expect(download).toBeEnabled({ timeout: 30_000 });
  await Promise.all([page.waitForEvent('download'), download.click()]);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await dialog.getByText('Gambar', { exact: true }).click();
  await expect(download).toBeEnabled({ timeout: 30_000 });
  await Promise.all([page.waitForEvent('download'), download.click()]);

  // Start a second document, then look at both in the list.
  await page.getByRole('button', { name: 'Dokumen saya' }).click();
  await page.getByRole('button', { name: 'Dokumen baru' }).click();
  await uploadFiles(page, [pdfFile(`${FILE_STEM}-2.pdf`, [SECRET])]);
  await page.getByRole('button', { name: 'Dokumen saya' }).click();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2);

  const leaks = requests.filter((request) => {
    const url = request.url();
    if (url.startsWith('blob:') || url.startsWith('data:')) return false;
    const carried = [
      url,
      decodeURIComponent(url),
      request.postData() ?? '',
      JSON.stringify(request.headers()),
    ].join('\n');
    return carried.includes(SECRET) || carried.toLowerCase().includes(FILE_STEM);
  });
  expect(leaks.map((request) => request.url())).toEqual([]);

  // Only static assets are fetched once a document is open: no query strings, no bodies.
  const network = requests.filter((request) => /^https?:/.test(request.url()));
  // The lazy chunks (pdf.js, docx-preview) were fetched, so the recording did see requests.
  expect(network.some((request) => request.url().includes('docx-preview'))).toBe(true);
  for (const request of network) {
    expect(request.method(), request.url()).toBe('GET');
    expect(new URL(request.url()).search, request.url()).toBe('');
    expect(request.postData(), request.url()).toBeNull();
  }
});
