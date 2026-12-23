// Checks a published Squarespace site the way a logged-out visitor sees it.
// Read-only: it opens public pages and blocks every request that could submit
// or change something, so forms, carts and analytics are never touched.
//
//   node scripts/squarespace-check.mjs https://example.squarespace.com
//   node scripts/squarespace-check.mjs https://example.squarespace.com donate about
//
// Leave out the leading slash: Git Bash on Windows turns "/donate" into a folder.
// With no paths it checks every page in the sitemap except single product pages
// (add --products to include them). Exits with 1 if anything failed, 2 if it
// couldn't run.
import { chromium } from '@playwright/test';

const WIDTHS = [320, 375, 414];
const PAGES_AT_ONCE = 4;
const LINKS_AT_ONCE = 8;
// Sites that turn away automated visitors. The link may still work for people.
const BLOCKED_STATUSES = new Set([401, 403, 405, 429, 999]);

const args = process.argv.slice(2);
const includeProducts = args.includes('--products');
const [siteArg, ...paths] = args.filter((arg) => !arg.startsWith('--'));
if (!siteArg || !/^https?:\/\//.test(siteArg) || paths.some((path) => /^[A-Za-z]:/.test(path))) {
  console.error('Usage: node scripts/squarespace-check.mjs <https://site> [page ...] [--products]');
  process.exit(2);
}

const failures = new Set();
const warnings = new Set();
const fail = (where, message) => failures.add(`${where}: ${message}`);
const warn = (where, message) => warnings.add(`${where}: ${message}`);

/** Runs `work` on every item, at most `limit` at a time. */
async function inParallel(items, limit, work) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
}

const get = (url) => fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20_000) });

async function pagesToCheck(origin) {
  if (paths.length) return paths.map((path) => new URL(path, origin).href);
  const response = await get(`${origin}/sitemap.xml`);
  if (!response.ok) throw new Error(`No sitemap (HTTP ${response.status}). Is the site public?`);
  const locations = [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) =>
    url.trim().replaceAll('&amp;', '&'),
  );
  const pages = new Set([`${origin}/`]);
  for (const location of locations) {
    const { pathname } = new URL(location);
    if (includeProducts || !pathname.includes('/p/')) pages.add(origin + pathname);
  }
  return [...pages];
}

/** Runs in the page: what's wrong with the layout at the current width. */
function inspectLayout() {
  const width = document.documentElement.clientWidth;
  // Try to scroll, because scrollWidth also counts content the page clips.
  window.scrollTo(10_000, 0);
  const scrolls = Math.max(window.scrollX, document.body.scrollLeft);
  window.scrollTo(0, 0);
  const culprits = [];
  if (scrolls > 1) {
    for (const element of document.body.querySelectorAll('*')) {
      const box = element.getBoundingClientRect();
      if (box.width && box.right > width + 1) {
        const id = element.id ? `#${element.id}` : `.${[...element.classList].slice(0, 2).join('.')}`;
        culprits.push(`${element.tagName.toLowerCase()}${id}`);
      }
    }
  }
  return { scrolls, culprits: culprits.slice(-3) };
}

/** Runs in the page: links, images and forms. */
function collectContent() {
  return {
    title: document.title,
    locked: Boolean(document.querySelector('.password-page, input[type="password"]')),
    links: [...document.querySelectorAll('a[href]')].map((link) => ({
      url: link.href,
      raw: link.getAttribute('href').trim(),
    })),
    ids: [...document.querySelectorAll('[id], a[name]')].map((element) => element.id || element.name),
    brokenImages: [...document.images]
      .filter((image) => image.currentSrc && image.complete && !image.naturalWidth)
      .map((image) => image.currentSrc.split('?')[0]),
    forms: document.querySelectorAll('.form-block form, .sqs-block-form form, form.react-form-contents').length,
    stylesheets: [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.href),
  };
}

const started = Date.now();
let browser;
try {
  const home = await get(siteArg);
  if (!home.ok) throw new Error(`The site returned HTTP ${home.status}.`);
  const { origin } = new URL(home.url);
  const pages = await pagesToCheck(origin);
  browser = await chromium.launch();
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  await context.route('**/*', (route) =>
    ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort(),
  );

  const links = new Map(); // address -> first page it was found on
  const customCss = new Set();
  const formPages = [];

  await inParallel(pages, PAGES_AT_ONCE, async (url) => {
    const name = new URL(url).pathname;
    const page = await context.newPage();
    page.on('pageerror', (error) => warn(name, `script error: ${error.message.split('\n')[0]}`));
    try {
      await page.setViewportSize({ width: WIDTHS[0], height: 800 });
      const response = await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
      if (!response?.ok()) return fail(name, `the page returned HTTP ${response?.status()}`);

      // Scroll through once so lazy images load.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((done) => setTimeout(done, 60));
        }
      });
      await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(250);
        const { scrolls, culprits } = await page.evaluate(inspectLayout);
        if (scrolls > 1) {
          fail(name, `scrolls sideways by ${Math.round(scrolls)}px at ${width}px wide (${culprits.join(', ')})`);
        }
      }

      const content = await page.evaluate(collectContent);
      if (content.locked) return fail(name, 'asks for a password, so its content was not checked');
      content.brokenImages.forEach((image) => fail(name, `image didn't load: ${image}`));
      if (content.forms) formPages.push(name);
      content.stylesheets
        .filter((href) => /custom-css|custom\.css/.test(href) && !href.includes('/universal/'))
        .forEach((href) => customCss.add(href));

      for (const { url: href, raw } of content.links) {
        if (raw === '#' || raw === '') {
          warn(name, 'has a link that goes nowhere ("#")');
        } else if (/^https?:/.test(href)) {
          const target = new URL(href);
          const samePage = target.origin === origin && target.pathname === name;
          if (samePage && target.hash && !content.ids.includes(decodeURIComponent(target.hash.slice(1)))) {
            fail(name, `link to ${target.hash}, which isn't on the page`);
          }
          target.hash = '';
          if (!links.has(target.href)) links.set(target.href, name);
        }
      }
    } catch (error) {
      fail(name, `couldn't be checked: ${error.message.split('\n')[0]}`);
    } finally {
      await page.close();
    }
  });

  // When custom CSS doesn't compile, Squarespace serves the error text as the
  // stylesheet and every custom style on the site disappears.
  for (const href of customCss) {
    const response = await get(href);
    const css = (await response.text()).trim();
    if (!response.ok) fail('Custom CSS', `returned HTTP ${response.status}`);
    else if (!css.includes('{') || /^\W*(\w*error\b|INVALID_)/i.test(css)) {
      fail('Custom CSS', `didn't compile: ${css.slice(0, 120)}`);
    }
  }
  if (!customCss.size) warn('Custom CSS', 'no custom stylesheet found, so it was not checked');

  await inParallel(links, LINKS_AT_ONCE, async ([href, page]) => {
    // Cart and account links act on the visitor's session, so leave them alone.
    if (/\/(cart|checkout|account|logout)\b/.test(new URL(href).pathname)) return;
    try {
      const response = await get(href);
      await response.body?.cancel();
      if (response.ok) return;
      if (BLOCKED_STATUSES.has(response.status) && !href.startsWith(origin)) {
        warn(page, `check by hand, the site blocks automated visits: ${href}`);
      } else {
        fail(page, `broken link (HTTP ${response.status}): ${href}`);
      }
    } catch {
      warn(page, `link didn't respond: ${href}`);
    }
  });

  console.log(`\nChecked ${origin} as a logged-out visitor`);
  console.log(
    `${pages.length} pages at ${WIDTHS.join(', ')} px, ${links.size} links, ` +
      `${customCss.size} custom stylesheet(s), ${Math.round((Date.now() - started) / 1000)}s`,
  );
  const list = (title, items) => {
    if (items.length) console.log(`\n${title} (${items.length})\n${items.sort().map((item) => `  - ${item}`).join('\n')}`);
  };
  list('FAILED', [...failures]);
  list('Look at these', [...warnings]);
  list('Test these forms by hand', formPages);
  console.log(failures.size ? '\nResult: FAILED' : '\nResult: passed');
  process.exitCode = failures.size ? 1 : 0;
} catch (error) {
  console.error(`Couldn't run the check: ${error.message}`);
  process.exitCode = 2;
} finally {
  await browser?.close();
}
