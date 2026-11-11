// Renders raster favicons from public/favicon.svg (Playwright + png-to-ico).
// Run: npm run favicons
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import pngToIco from 'png-to-ico';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, 'public');
const svg = readFileSync(join(publicDir, 'favicon.svg'), 'utf8');

const RASTER = [
  { file: 'favicon-16x16.png', size: 16 },
  { file: 'favicon-32x32.png', size: 32 },
  { file: 'apple-touch-icon.png', size: 180 },
];

function pageHtml(size) {
  return `<!doctype html><html><head><style>
    html, body { margin: 0; width: ${size}px; height: ${size}px; background: #fff9f2; }
    svg { display: block; width: ${size}px; height: ${size}px; }
  </style></head><body>${svg}</body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage();

for (const { file, size } of RASTER) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(pageHtml(size), { waitUntil: 'load' });
  await page.locator('svg').screenshot({ path: join(publicDir, file), omitBackground: false });
}

await browser.close();

const ico = await pngToIco([
  join(publicDir, 'favicon-16x16.png'),
  join(publicDir, 'favicon-32x32.png'),
]);
writeFileSync(join(publicDir, 'favicon.ico'), ico);

console.log('Wrote favicon.ico, favicon-16x16.png, favicon-32x32.png, apple-touch-icon.png');
