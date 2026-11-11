// Generates public/og-image.png (1200x630), the social preview image used by
// Open Graph / Twitter cards. Renders an on-brand HTML card with Playwright's
// Chromium and screenshots it. Run with: npm run og-image
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const font = (pkg, file) =>
  readFileSync(
    fileURLToPath(new URL(`../node_modules/@fontsource-variable/${pkg}/files/${file}`, import.meta.url)),
  ).toString('base64');

const display = font('bricolage-grotesque', 'bricolage-grotesque-latin-opsz-normal.woff2');
const body = font('plus-jakarta-sans', 'plus-jakarta-sans-latin-wght-normal.woff2');

const html = `<!doctype html><html><head><style>
  @font-face { font-family: Display; src: url(data:font/woff2;base64,${display}) format('woff2'); font-weight: 200 800; }
  @font-face { font-family: Body; src: url(data:font/woff2;base64,${body}) format('woff2'); font-weight: 200 800; }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; background: #fff9f2; color: #2d2420; font-family: Body, sans-serif;
         padding: 72px 80px; display: flex; flex-direction: column; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 16px; font-family: Display; font-weight: 800;
           font-size: 44px; letter-spacing: -0.03em; color: #ad4a15; }
  h1 { font-family: Display; font-weight: 700; font-size: 92px; line-height: 1.02; letter-spacing: -0.035em; max-width: 15ch; }
  .hl { background: linear-gradient(#ffd98a, #ffd98a) left bottom / 100% 38% no-repeat; padding: 0 4px; }
  .tick { display: inline-block; width: 66px; height: 66px; margin-left: 10px; vertical-align: -2px; }
  .foot { display: flex; justify-content: space-between; align-items: flex-end; }
  .eyebrow { font-family: ui-monospace, Consolas, monospace; font-size: 24px; letter-spacing: 0.08em;
             text-transform: uppercase; color: #ad4a15; }
  .url { font-size: 30px; font-weight: 600; padding: 12px 22px; background: #f08a4e; border: 2px solid #2d2420;
         box-shadow: 4px 4px 0 #fff9f2, 6px 6px 0 #2d2420, 10px 10px 0 #ffd98a, 12px 12px 0 #2d2420; }
</style></head><body>
  <div class="brand">
    <svg width="56" height="56" viewBox="6 6 52 52"><path d="M11 9h20a23 23 0 0 1 0 46H11z" fill="#f08a4e" stroke="#f08a4e" stroke-width="4" stroke-linejoin="miter"/><path d="M19 33l7 7 13-15" fill="none" stroke="#2d2420" stroke-width="6.5" stroke-linecap="square" stroke-linejoin="miter"/></svg>
    Doable
  </div>
  <h1>Got an idea? Let's make it <span class="hl">doable.</span><svg class="tick" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6" fill="none" stroke="#f08a4e" stroke-width="3.6" stroke-linecap="square" stroke-linejoin="miter"/></svg></h1>
  <div class="foot">
    <p class="eyebrow">Indie software studio · Websites &amp; apps</p>
    <p class="url">hidoable.com</p>
  </div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
const out = fileURLToPath(new URL('../public/og-image.png', import.meta.url));
await page.screenshot({ path: out, type: 'png' });
await browser.close();
console.log(`Wrote ${out}`);
