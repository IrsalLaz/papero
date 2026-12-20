// Renders the PNG brand assets from the SVG files next to this script.
// Run from the repo root: node docs/brand/render.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const base64 = (path) => readFileSync(path).toString('base64');
const image = (name) => `data:image/svg+xml;base64,${base64(`${here}${name}.svg`)}`;
const font = base64(
  `${root}node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2`,
);

const CSS = `
  @font-face { font-family: Inter; font-weight: 100 900; src: url(data:font/woff2;base64,${font}); }
  * { margin: 0; box-sizing: border-box; }
  html { background: transparent; }
  body { width: 100vw; height: 100vh; overflow: hidden; font-family: Inter; color: #172033; }
  .card { width: 100%; height: 100%; background: #fbfaf7; position: relative; overflow: hidden; }
  .navy { background: #14233f; color: #fff; }
  .center { display: grid; place-content: center; justify-items: center; text-align: center; }
  h1 { font-weight: 650; letter-spacing: -0.035em; line-height: 1.04; }
  h1 em { font-style: normal; color: #0e7550; }
  .navy h1 em { color: #4cd198; }
  p { color: #5c6470; line-height: 1.4; }
  .navy p { color: #c3cad6; }
  .sheet { position: absolute; }
`;

const icon = (name) => `<img src="${image(name)}" style="width:100vw;height:100vh;display:block">`;

/** [file, width, height, body] */
const ASSETS = [
  [
    'public/favicon-32.png',
    32,
    32,
    `<img src="data:image/svg+xml;base64,${base64(`${root}public/favicon.svg`)}" style="width:32px;display:block">`,
  ],
  ['public/apple-touch-icon.png', 180, 180, icon('app-icon')],
  ['docs/brand/app-icon-192.png', 192, 192, icon('app-icon')],
  ['docs/brand/app-icon-512.png', 512, 512, icon('app-icon')],
  ['docs/brand/social/profile-1024.png', 1024, 1024, icon('app-icon')],
  [
    'docs/brand/social/link-preview-1200x630.png',
    1200,
    630,
    `<div class="card" style="padding:72px 80px">
      <img src="${image('logo')}" style="height:56px;display:block">
      <h1 style="font-size:96px;margin-top:76px">Scan. Clean.<br>Sign. <em>Done.</em></h1>
      <p style="font-size:32px;margin-top:36px">Your files never leave your device.</p>
      <img class="sheet" src="${image('symbol')}" style="height:470px;right:88px;top:80px">
    </div>`,
  ],
  [
    'docs/brand/social/header-1500x500.png',
    1500,
    500,
    `<div class="card navy center">
      <h1 style="font-size:92px">Scan. Clean. Sign. <em>Done.</em></h1>
      <p style="font-size:32px;margin-top:28px">Simple documents. Private by nature.</p>
    </div>`,
  ],
  [
    'docs/brand/social/post-1080.png',
    1080,
    1080,
    `<div class="card navy" style="padding:96px">
      <img src="${image('logo-reversed')}" style="height:68px;display:block">
      <h1 style="font-size:132px;margin-top:210px">Your files never leave <em>your device.</em></h1>
      <p style="font-size:42px;margin-top:56px">Clean, edit, sign, and export documents right in your browser.</p>
    </div>`,
  ],
];

mkdirSync(`${here}social`, { recursive: true });
const browser = await chromium.launch();
for (const [file, width, height, body] of ASSETS) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<style>${CSS}</style>${body}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${root}${file}`, omitBackground: true });
  await page.close();
}
await browser.close();
