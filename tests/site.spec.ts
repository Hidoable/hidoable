import { test, expect, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { loadEnv } from 'vite';
import {
  ABOUT,
  CONTACT,
  FAQ,
  NAV,
  NAV_MORE,
  OFFER,
  PRICING,
  SITE,
  TEAM,
  WORK,
} from '../src/consts';
import { isOfferOpen, spotsLeft } from '../src/lib/offer';

const HEADLINE = "Got an idea? Let's make it doable.";

/** Collects console errors and uncaught page errors so a test can assert there were none. */
function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

/** CSS motion animation names on the page (headline + content fade). */
function motionAnimationNames(page: Page) {
  return page.evaluate(() =>
    document
      .getAnimations()
      .map((a) => (a as CSSAnimation).animationName)
      .filter(
        (name) =>
          typeof name === 'string' &&
          (name.startsWith('headline-') ||
            name === 'content-fade' ||
            name === 'content-rise'),
      ),
  );
}

test.describe('page loads', () => {
  test('home page renders every section without errors', async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);

    await expect(page).toHaveTitle(/Doable/);
    await expect(page.getByRole('heading', { level: 1, name: HEADLINE })).toBeAttached();
    await expect(page.getByRole('link', { name: 'Doable', exact: true })).toBeVisible();

    for (const id of ['services', 'process', 'work', 'offer', 'pricing', 'contact']) {
      await expect(page.locator(`#${id}`)).toBeVisible();
    }

    await page.evaluate(() => document.fonts.ready);
    expect(errors).toEqual([]);
  });

  test('brand fonts are applied', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() => ({
      h1: getComputedStyle(document.querySelector('h1')!).fontFamily,
      body: getComputedStyle(document.body).fontFamily,
    }));
    expect(fonts.h1).toContain('Bricolage Grotesque');
    expect(fonts.body).toContain('Plus Jakarta Sans');
  });

  test('favicon assets are served', async ({ request }) => {
    const svg = await request.get('/favicon.svg');
    expect(svg.status()).toBe(200);
    expect(svg.headers()['content-type']).toContain('svg');

    const ico = await request.get('/favicon.ico');
    expect(ico.status()).toBe(200);
    expect(ico.headers()['content-type']).toMatch(/icon|octet-stream|x-icon/i);

    const png = await request.get('/favicon-32x32.png');
    expect(png.status()).toBe(200);
    expect(png.headers()['content-type']).toContain('png');
  });

  test('unknown pages show the 404 page', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back home' })).toBeVisible();
  });

  test('contact form fields are labelled', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-01T12:00:00') });
    await page.goto('/');
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('What do you need?')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible();

    const project = page.getByLabel('What do you want to build?');
    await expect(project).toHaveAttribute('required', '');
    await expect(project.locator('option')).toHaveText([
      CONTACT.project.placeholder,
      ...CONTACT.project.options,
    ]);
    const budget = page.getByLabel('Budget');
    await expect(budget).not.toHaveAttribute('required');
    await expect(budget.locator('option')).toHaveText([
      CONTACT.budget.placeholder,
      ...CONTACT.budget.options,
    ]);
    const path = page.getByRole('group', { name: /Template or custom\?/ });
    for (const option of CONTACT.path.options) {
      await expect(path.getByRole('radio', { name: option })).not.toBeChecked();
    }
    await expect(page.getByLabel(CONTACT.founding.label)).not.toBeChecked();
  });

  test('every form field a screen reader can reach has a label', async ({ page }) => {
    await page.goto('/');
    // Hidden inputs and display: none fields are left out of the accessibility tree.
    const fields = page.locator(
      '#contact-form :is(input:not([type="hidden"]), select, textarea):visible',
    );
    expect(await fields.count()).toBeGreaterThan(5);
    for (const field of await fields.all()) {
      await expect(field).toHaveAccessibleName(/\S/);
    }
  });

  test('the spam trap is hidden from people, screen readers and the keyboard', async ({
    page,
  }) => {
    await page.goto('/');
    const trap = page.locator('#contact-form input[name="botcheck"]');
    // Still in the HTML for bots to find and fill.
    await expect(trap).toHaveCount(1);
    // display: none, not just moved off-screen, so it's out of the accessibility
    // tree and the tab order too.
    await expect(trap).toBeHidden();
    await expect(trap).toHaveCSS('display', 'none');
    // Every checkbox a screen reader can find has a name (only the founding one).
    for (const box of await page.locator('#contact-form').getByRole('checkbox').all()) {
      await expect(box).toHaveAccessibleName(/\S/);
    }
  });

  test('the spam trap stays hidden where the CSP blocks inline styles', async ({ page }) => {
    // Browsers without style-src-attr support (e.g. Safari before 15.4) ignore
    // that exception, so style="" attributes are blocked. Drop it to act like one.
    await page.route((url) => url.pathname === '/', async (route) => {
      const response = await route.fetch();
      const html = (await response.text()).replace("style-src-attr 'unsafe-inline';", '');
      expect(html.match(/content-security-policy" content="([^"]*)"/i)?.[1]).not.toContain(
        'style-src-attr',
      );
      await route.fulfill({ response, body: html });
    });
    await page.goto('/');
    const trap = page.locator('#contact-form input[name="botcheck"]');
    await expect(trap).toBeHidden();
    await expect(trap).toHaveCSS('display', 'none');
  });
});

test.describe('contact form delivery', () => {
  const WEB3FORMS = 'https://api.web3forms.com/submit';

  async function fillForm(page: Page) {
    await page.getByLabel('Name').fill('Test Person');
    await page.getByLabel('Email').fill('test@example.com');
    await page.getByLabel('What do you want to build?').selectOption('Website');
    await page.getByLabel('What do you need?').fill('A small website.');
  }

  /** Lets the mocked tests submit even on a key-less build. */
  async function enableSending(page: Page) {
    await page.locator('#contact-form').evaluate((form: HTMLFormElement) => {
      form.dataset.configured = 'true';
      (form.querySelector('input[name="access_key"]') as HTMLInputElement).value = 'test-key';
      (form.querySelector('#contact-submit') as HTMLButtonElement).disabled = false;
    });
  }

  test('access key comes from the environment, never a hardcoded value', async ({ page }) => {
    await page.goto('/');
    const form = page.locator('#contact-form');
    const key = await form.locator('input[name="access_key"]').inputValue();
    const configured = await form.getAttribute('data-configured');
    expect(key).not.toBe('YOUR_WEB3FORMS_ACCESS_KEY');
    // Set (local .env / Netlify) or unset (CI), and the flag matches.
    expect(configured).toBe(key ? 'true' : 'false');
  });

  test('a build without a key cannot submit, even without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    let requests = 0;
    await page.route(WEB3FORMS, async (route) => {
      requests++;
      await route.abort();
    });
    await page.goto('/');
    const form = page.locator('#contact-form');
    const submit = page.locator('#contact-submit');
    const status = page.locator('#contact-status');
    if ((await form.getAttribute('data-configured')) === 'true') {
      // Keyed build (local .env / Netlify): sending is enabled, no notice.
      await expect(submit).toBeEnabled();
      await expect(status).toHaveText('');
    } else {
      // Key-less build (CI): disabled button and a visible email notice in the HTML.
      await expect(submit).toBeDisabled();
      await expect(status).toHaveText(
        `Our form is offline right now. Please email us at ${SITE.email} instead.`,
      );
      await expect(status.getByRole('link', { name: SITE.email })).toHaveAttribute(
        'href',
        `mailto:${SITE.email}`,
      );
      await fillForm(page);
      await page.getByLabel('Name').press('Enter');
      await page.waitForTimeout(300);
      expect(requests).toBe(0);
      expect(new URL(page.url()).hostname).toBe('127.0.0.1');
    }
    await context.close();
  });

  test('sends the form to Web3Forms and shows a thank-you', async ({ page }) => {
    const sent: string[] = [];
    // Mocked: tests never send real email.
    await page.route(WEB3FORMS, async (route) => {
      sent.push(route.request().postData() ?? '');
      await route.fulfill({ json: { success: true } });
    });
    await page.goto('/');
    await enableSending(page);
    await fillForm(page);
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.locator('#contact-status')).toHaveText("Thanks! We'll get back to you soon.");
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('test-key');
    expect(sent[0]).toContain('test@example.com');
  });

  test('sends what they want to build, the path, budget and founding interest', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-12-01T12:00:00') });
    let body = '';
    await page.route(WEB3FORMS, async (route) => {
      body = route.request().postData() ?? '';
      await route.fulfill({ json: { success: true } });
    });
    await page.goto('/');
    await enableSending(page);
    await fillForm(page);
    await page.getByLabel('What do you want to build?').selectOption('Web app');
    await page.getByRole('radio', { name: 'Custom' }).check();
    await page.getByLabel('Budget').selectOption('$5,000–$10,000');
    await page.getByLabel(CONTACT.founding.label).check();
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('#contact-status')).toHaveText("Thanks! We'll get back to you soon.");

    // Readable field names, so the enquiry email says what each value is.
    const escape = (t: string) => t.replace(/[$.]/g, '\\$&');
    const field = (name: string, value: string) =>
      expect(body).toMatch(new RegExp(`name="${name}"\\r\\n\\r\\n${escape(value)}\\r\\n`));
    field(CONTACT.project.name, 'Web app');
    field(CONTACT.path.name, 'Custom');
    field(CONTACT.budget.name, '$5,000–$10,000');
    field(CONTACT.founding.name, CONTACT.founding.value);
  });

  test('asks what they want to build before sending', async ({ page }) => {
    let requests = 0;
    await page.route(WEB3FORMS, async (route) => {
      requests++;
      await route.fulfill({ json: { success: true } });
    });
    await page.goto('/');
    await enableSending(page);
    await page.getByLabel('Name').fill('Test Person');
    await page.getByLabel('Email').fill('test@example.com');
    await page.getByLabel('What do you need?').fill('A small website.');
    await page.getByRole('button', { name: 'Send message' }).click();
    const project = page.getByLabel('What do you want to build?');
    expect(await project.evaluate((el: HTMLSelectElement) => el.validity.valueMissing)).toBe(true);
    await expect(project).toBeFocused();
    expect(requests).toBe(0);
  });

  test('without a key, points people to email and sends nothing', async ({ page }) => {
    let requests = 0;
    await page.route(WEB3FORMS, async (route) => {
      requests++;
      await route.abort();
    });
    await page.goto('/');
    await page.locator('#contact-form').evaluate((form: HTMLFormElement) => {
      form.dataset.configured = 'false';
      (form.querySelector('#contact-submit') as HTMLButtonElement).disabled = false;
    });
    await fillForm(page);
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.locator('#contact-status')).toHaveText(
      `Our form is offline right now. Please email us at ${SITE.email} instead.`,
    );
    expect(requests).toBe(0);
  });

  for (const ok of [true, false]) {
    test(`keeps keyboard focus on the button while sending, and after ${ok ? 'success' : 'an error'}`, async ({
      page,
    }) => {
      let requests = 0;
      let release!: () => void;
      const replied = new Promise<void>((resolve) => (release = resolve));
      await page.route(WEB3FORMS, async (route) => {
        requests++;
        await replied; // hold the reply so the sending state can be checked
        await route.fulfill({ json: { success: ok, message: ok ? '' : 'Invalid key' } });
      });
      await page.goto('/');
      await enableSending(page);
      await fillForm(page);
      const submit = page.getByRole('button', { name: 'Send message' });
      await submit.focus();
      await page.keyboard.press('Enter');

      // While sending: focus stays put, the button says it's unavailable, and a
      // second press doesn't send the form again.
      await expect(page.locator('#contact-status')).toHaveText('Sending…');
      await expect(submit).toBeFocused();
      await expect(submit).toHaveAttribute('aria-disabled', 'true');
      await page.keyboard.press('Enter');
      release();

      await expect(page.locator('#contact-status')).toHaveText(
        ok ? "Thanks! We'll get back to you soon." : /^Something went wrong\./,
      );
      await expect(submit).toBeFocused();
      await expect(submit).not.toHaveAttribute('aria-disabled', 'true');
      expect(requests).toBe(1);
    });
  }

  for (const [name, reply] of [
    ['Web3Forms says no', { json: { success: false, message: 'Invalid key' } }],
    ['the server errors', { status: 500, body: '<h1>Server error</h1>' }],
    ['the network fails', null],
  ] as const) {
    test(`when ${name}, links our email and keeps what they typed`, async ({ page }) => {
      await page.route(WEB3FORMS, (route) => (reply ? route.fulfill(reply) : route.abort()));
      await page.goto('/');
      await enableSending(page);
      await fillForm(page);
      await page.getByRole('button', { name: 'Send message' }).click();

      const status = page.locator('#contact-status');
      await expect(status).toHaveText(
        `Something went wrong. Please email us at ${SITE.email} instead.`,
      );
      await expect(status.getByRole('link', { name: SITE.email })).toHaveAttribute(
        'href',
        `mailto:${SITE.email}`,
      );
      // Nothing is lost: the message is still there to copy, and they can retry.
      await expect(page.getByLabel('What do you need?')).toHaveValue('A small website.');
      await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
    });
  }
});

test.describe('security headers', () => {
  /** Records every CSP violation, from before the first script runs. */
  async function trackCspViolations(page: Page) {
    await page.addInitScript(() => {
      const w = window as unknown as { cspViolations: string[] };
      w.cspViolations = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        w.cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`),
      );
    });
    return () => page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);
  }

  for (const path of ['/', '/about/', '/no-such-page/']) {
    test(`${path} has a strict Content Security Policy`, async ({ page }) => {
      await page.goto(path);
      const csp = await page
        .locator('meta[http-equiv="content-security-policy"]')
        .getAttribute('content');
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("form-action 'self' https://api.web3forms.com https://web3forms.com");
      // Scripts and <style> blocks are allowed by hash, never wholesale.
      const directive = (name: string) =>
        csp!.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) ?? '';
      expect(directive('script-src')).toMatch(/'sha256-/);
      expect(directive('script-src')).not.toContain("'unsafe-inline'");
      expect(directive('style-src')).not.toContain("'unsafe-inline'");
    });
  }

  test('nothing on the page breaks the policy, even while using it', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-01T12:00:00') });
    const violations = await trackCspViolations(page);
    await page.route('https://api.web3forms.com/submit', (route) =>
      route.fulfill({ json: { success: true } }),
    );
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    // The inline theme script ran (it sets data-theme before first paint).
    expect(await page.locator('html').getAttribute('data-theme')).toMatch(/light|dark/);
    await page.getByRole('button', { name: /theme/i }).click();
    // The offer is left out of the build once it ends, so only click it if it's there.
    const claim = page.locator('[data-claim-spot]').first();
    if (await claim.count()) await claim.click();

    await page.locator('#contact-form').evaluate((form: HTMLFormElement) => {
      form.dataset.configured = 'true';
      (form.querySelector('#contact-submit') as HTMLButtonElement).disabled = false;
    });
    await page.getByLabel('Name').fill('Test Person');
    await page.getByLabel('Email').fill('test@example.com');
    await page.getByLabel('What do you want to build?').selectOption('Website');
    await page.getByLabel('What do you need?').fill('A small website.');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('#contact-status')).toHaveText("Thanks! We'll get back to you soon.");
    // Check now: loading another page starts a fresh list.
    expect(await violations()).toEqual([]);

    await page.goto('/about/');
    await page.evaluate(() => document.fonts.ready);
    expect(await violations()).toEqual([]);
  });

  test('without JavaScript, the form can reach the Web3Forms success page', async ({ page }) => {
    // A plain POST (no JS) is redirected to web3forms.com, and the browser
    // checks form-action on that redirect too.
    await page.route('https://api.web3forms.com/submit', (route) =>
      route.fulfill({ status: 303, headers: { location: 'https://web3forms.com/success' } }),
    );
    await page.route('https://web3forms.com/success', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<h1>Form submitted</h1>' }),
    );
    await page.goto('/');
    await page.locator('#contact-form').evaluate((form: HTMLFormElement) => {
      (form.querySelector('input[name="access_key"]') as HTMLInputElement).value = 'test-key';
      // submit() skips the page's fetch handler: the same native POST as without JS.
      form.submit();
    });
    await expect(page.getByRole('heading', { name: 'Form submitted' })).toBeVisible();
  });

  test('Netlify headers force HTTPS, block framing and cache hashed assets', () => {
    // Normalized to LF, so a Windows checkout (CRLF) parses the same.
    const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8').replace(
      /\r\n/g,
      '\n',
    );
    const block = (path: string) => {
      const start = headers.indexOf(`\n${path}\n`);
      expect(start, `${path} rule`).toBeGreaterThan(-1);
      const rest = headers.slice(start + path.length + 2);
      return rest.slice(0, rest.search(/\n\S|$/));
    };
    const all = block('/*');
    expect(all).toMatch(/Strict-Transport-Security: max-age=31536000/);
    expect(all).toContain("Content-Security-Policy: frame-ancestors 'none'");
    expect(all).toContain('X-Frame-Options: DENY');
    expect(all).toContain('X-Content-Type-Options: nosniff');
    expect(all).toContain('Referrer-Policy: strict-origin-when-cross-origin');
    expect(block('/_astro/*')).toContain('Cache-Control: public, max-age=31536000, immutable');
  });
});

test.describe('Cloudflare Web Analytics', () => {
  const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';
  const RUM = 'https://cloudflareinsights.com/cdn-cgi/rum';
  // The token the build saw. The build runs in a child process, so read it the
  // way Astro does (Vite's loadEnv: the shell's environment, then .env files),
  // not from this process's environment alone.
  const TOKEN = loadEnv('production', process.cwd(), 'PUBLIC_').PUBLIC_CF_ANALYTICS_TOKEN;

  test('adds the beacon only when a token is set', async ({ page }) => {
    await page.goto('/');
    const beacon = page.locator(`script[src="${BEACON}"]`);
    const preconnect = page.locator('link[rel="preconnect"][href="https://cloudflareinsights.com"]');
    if (TOKEN) {
      // A build with a token (local .env): one deferred beacon carrying it,
      // and an early connection to the host it reports to.
      await expect(beacon).toHaveCount(1);
      await expect(beacon).toHaveAttribute('defer', '');
      expect(JSON.parse((await beacon.getAttribute('data-cf-beacon'))!)).toEqual({
        token: TOKEN,
      });
      await expect(preconnect).toHaveCount(1);
      // Credentialed, like sendBeacon's report, so the report reuses it.
      await expect(preconnect).not.toHaveAttribute('crossorigin');
    } else {
      // CI, forks and previews without the variable send nothing, and don't
      // open a connection to Cloudflare either.
      await expect(beacon).toHaveCount(0);
      await expect(preconnect).toHaveCount(0);
    }
  });

  test('the CSP lets the beacon load and send a page view', async ({ page }) => {
    const violations: string[] = [];
    await page.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) =>
        console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`),
      );
    });
    page.on('console', (msg) => {
      if (msg.text().startsWith('CSP:')) violations.push(msg.text());
    });
    // Add the tag as a token build would (replacing the build's own, if it has
    // one), and stand in for Cloudflare: a stub beacon that reads its token and
    // reports like the real one (sendBeacon).
    await page.route((url) => url.pathname === '/', async (route) => {
      const response = await route.fetch();
      const tag = `<script defer src="${BEACON}" data-cf-beacon='{"token":"test-token"}'></script>`;
      const html = (await response.text())
        .replace(/<script\b[^>]*static\.cloudflareinsights\.com[^>]*><\/script>/g, '')
        .replace('</head>', `${tag}</head>`);
      await route.fulfill({ response, body: html });
    });
    await page.route(BEACON, (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `{
  const { token } = JSON.parse(document.currentScript.dataset.cfBeacon);
  navigator.sendBeacon(${JSON.stringify(RUM)}, JSON.stringify({ token }));
}`,
      }),
    );
    const sent = page.waitForRequest(RUM);
    await page.route(RUM, (route) => route.fulfill({ status: 204 }));

    await page.goto('/');
    expect((await sent).postData()).toContain('"token":"test-token"');
    expect(violations).toEqual([]);
  });
});

test.describe('page weight', () => {
  for (const path of ['/', '/about']) {
    test(`${path} inlines its CSS instead of blocking on stylesheets`, async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(path);
      await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(0);
      expect(await page.locator('style').count()).toBeGreaterThan(0);
      // The inlined CSS is applied: the CSP's style hashes cover it.
      expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain(
        'Plus Jakarta Sans',
      );
      expect(errors).toEqual([]);
    });
  }

  test('preloads exactly the font files the page uses', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const preloads = await page
      .locator('link[rel="preload"][as="font"]')
      .evaluateAll((links) => links.map((l) => new URL((l as HTMLLinkElement).href).pathname));
    expect(preloads).toHaveLength(2);
    // Each preload matches an @font-face src in the inlined CSS, so the font
    // downloads once and the preload isn't wasted.
    const css = (await page.locator('style').allTextContents()).join('');
    for (const href of preloads) expect(css).toContain(href);
    const fetched = await page.evaluate(() =>
      performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname),
    );
    for (const href of preloads) expect(fetched.filter((p) => p === href)).toHaveLength(1);
  });

  test.describe('team photos on a phone', () => {
    test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });

    test('download a file sized for the cropped photo, not the screen', async ({ page }) => {
      await page.goto('/about');
      const photos = page.locator('img.profile__img');
      expect(await photos.count()).toBeGreaterThan(0);
      for (const img of await photos.all()) {
        await img.scrollIntoViewIfNeeded();
        await expect(img).toHaveJSProperty('complete', true);
        const { picked, drawn, name } = await img.evaluate((el: HTMLImageElement) => {
          // The pixel width of the file the browser picked, from its srcset `w`
          // descriptor (naturalWidth is scaled by the srcset density, so it can't tell).
          const chosen = new URL(el.currentSrc).pathname;
          const entry = el.srcset
            .split(',')
            .map((c) => c.trim().split(/\s+/))
            .find(([url]) => new URL(url, location.href).pathname === chosen);
          // object-fit: cover draws the image at least as wide as the frame, and
          // as tall: a photo wider than the frame (e.g. square) is drawn wider.
          const aspect = el.naturalWidth / el.naturalHeight;
          return {
            picked: entry ? parseInt(entry[1], 10) : el.naturalWidth,
            drawn: Math.max(el.offsetWidth, el.offsetHeight * aspect),
            name: el.alt,
          };
        });
        // 2x detail after the crop (1px of rounding slack), but not a file
        // meant for desktops.
        expect(picked, name).toBeGreaterThanOrEqual(drawn * 2 - 2);
        expect(picked, name).toBeLessThanOrEqual(drawn * 2 * 1.25);
      }
    });
  });
});

test.describe('hero animation', () => {
  test('plays on landing and ends fully visible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');

    const names = await motionAnimationNames(page);
    for (const name of ['headline-rise', 'headline-pop', 'headline-draw', 'content-fade']) {
      expect(names).toContain(name);
    }

    // Wait for every animation to finish, then check the final state.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    const end = await page.evaluate(() => {
      const css = (sel: string) => getComputedStyle(document.querySelector(sel)!);
      return {
        words: [...document.querySelectorAll('.hero .w')].map((w) => getComputedStyle(w).opacity),
        tick: css('.hero .headline-anim__tick').opacity,
        tickStroke: css('.hero .headline-anim__tick path').strokeDashoffset,
        lead: css('.hero__lead').opacity,
        cta: css('.hero__cta').opacity,
      };
    });
    expect(end.words.length).toBeGreaterThan(0);
    expect(end.words.every((o) => o === '1')).toBe(true);
    expect(end.tick).toBe('1');
    expect(end.tickStroke).toBe('0px');
    expect(end.lead).toBe('1');
    expect(end.cta).toBe('1');
  });

  test('is skipped with reduced motion and everything shows immediately', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    expect(await motionAnimationNames(page)).toEqual([]);
    const opacities = await page.evaluate(() =>
      ['.hero .w', '.hero .headline-anim__tick', '.hero__lead', '.hero__cta'].flatMap((sel) =>
        [...document.querySelectorAll(sel)].map((el) => getComputedStyle(el).opacity),
      ),
    );
    expect(opacities.every((o) => o === '1')).toBe(true);
  });
});

test.describe('section motion and structure', () => {
  test('section titles are animated headings with accessible names', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 2, name: 'What we can build for you' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'What working with us looks like' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Be one of our first ten' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'What it costs' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Tell us about your project' }),
    ).toBeVisible();

    const sectionHeadings = page.locator('section.section-reveal h2 .headline-anim--in-view');
    await expect(sectionHeadings).toHaveCount(6);
  });

  test('sections are static, headings included; only the ticks animate in view', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');

    const content = [
      '#services .eyebrow',
      '#services .svc',
      '#services .services__note',
      '#process .step',
      '#offer .offer__text',
      '#offer .punch',
      '#pricing .eyebrow',
      '#pricing .receipt',
      '#contact .section__head > p:not(.eyebrow)',
      '#contact form',
    ];
    const contentState = () =>
      page.evaluate(
        (sels) =>
          sels.map((sel) => {
            const el = document.querySelector(sel)!;
            return {
              sel,
              opacity: getComputedStyle(el).opacity,
              transform: getComputedStyle(el).transform,
              animations: el.getAnimations().length,
            };
          }),
        content,
      );
    const visible = (sel: string) => ({ sel, opacity: '1', transform: 'none', animations: 0 });

    // Before scrolling: content and heading text are already fully shown,
    // while the tick is still waiting for its turn.
    const services = page.locator('#services');
    const tick = services.locator('h2 .headline-anim__tick');
    await expect(services).not.toHaveClass(/section-reveal--play/);
    expect(await contentState()).toEqual(content.map(visible));
    await expect(services.locator('h2 .w').first()).toHaveCSS('opacity', '1');
    await expect(tick).toHaveCSS('opacity', '0');

    // In view: only the tick plays.
    await services.scrollIntoViewIfNeeded();
    await expect(services).toHaveClass(/section-reveal--play/);
    const names = await services.evaluate((el) =>
      el.getAnimations({ subtree: true }).map((a) => (a as CSSAnimation).animationName),
    );
    expect(names.sort()).toEqual(['headline-draw', 'headline-pop']);

    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    await expect(tick).toHaveCSS('opacity', '1');
    await expect(tick.locator('path')).toHaveCSS('stroke-dashoffset', '0px');
    expect(await contentState()).toEqual(content.map(visible));
  });

  test('headings have a tick but no highlighter underline', async ({ page }) => {
    for (const path of ['/', '/about', '/faq']) {
      await page.goto(path);
      const headings = page.locator('.headline-anim');
      expect(await headings.count(), path).toBeGreaterThan(0);
      await expect(page.locator('.headline-anim__tick')).toHaveCount(await headings.count());
      const backgrounds = await headings
        .locator('.w')
        .evaluateAll((words) => words.map((w) => getComputedStyle(w).backgroundImage));
      expect(backgrounds.every((b) => b === 'none'), path).toBe(true);
    }
  });

  test('section tracks show on desktop and hide on mobile', async ({ page }) => {
    await page.goto('/');

    const tracks = page.locator('.section-track-wrap');
    await expect(tracks).toHaveCount(6);

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(tracks.first()).toBeVisible();

    await page.setViewportSize({ width: 375, height: 812 });
    for (let i = 0; i < (await tracks.count()); i++) {
      await expect(tracks.nth(i)).toBeHidden();
    }
  });

  test('tinted sections drop band borders but keep card accent bands', async ({ page }) => {
    await page.goto('/about');
    const section = page.locator('#team');
    const card = section.locator('.card').first();

    const sectionBorders = await section.evaluate((el) => {
      const s = getComputedStyle(el);
      return { top: s.borderTopWidth, bottom: s.borderBottomWidth };
    });
    expect(sectionBorders.top).toBe('0px');
    expect(sectionBorders.bottom).toBe('0px');

    const bandHeight = await card.evaluate((el) =>
      parseFloat(getComputedStyle(el, '::before').height),
    );
    expect(bandHeight).toBeGreaterThan(5);
    expect(bandHeight).toBeLessThan(8);
  });
});

test.describe('work section', () => {
  test('shows each project with its story, tags and link, from the data', async ({ page }) => {
    await page.goto('/');
    const work = page.locator('#work');
    await expect(work.getByRole('heading', { level: 2, name: WORK.heading })).toBeAttached();
    await expect(work.getByRole('article')).toHaveCount(WORK.projects.length);

    for (const project of WORK.projects) {
      const study = work.getByRole('article', { name: project.name });
      await expect(study.getByRole('heading', { level: 3, name: project.name })).toBeVisible();
      await expect(study.getByText(project.kind)).toBeVisible();
      await expect(study.getByText(project.tagline)).toBeVisible();
      for (const para of project.story) await expect(study.getByText(para)).toBeVisible();
      await expect(
        study.getByRole('list', { name: 'What we did' }).getByRole('listitem'),
      ).toHaveText(project.did);
      await expect(study.locator('.study__palette rect')).toHaveCount(project.palette.length);
      // Only words with a name on them are marked up as a quote; a stand-in isn't.
      await expect(study.locator('blockquote')).toHaveCount(project.quote?.by ? 1 : 0);
      if (project.quote) await expect(study.getByText(project.quote.text)).toBeVisible();
      if (project.quote?.by) {
        await expect(study.locator('figcaption')).toHaveText(project.quote.by);
      }

      const link = study.getByRole('link', { name: project.link.label });
      await expect(link).toHaveAttribute('href', project.link.href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', /noopener/);
      await expect(link).toHaveAccessibleName(/opens in a new tab/);
    }
  });

  // Checks the real screenshot once it's in src/assets/work/, and the stand-in until then.
  for (const project of WORK.projects) {
    const dir = 'src/assets/work';
    const hasShot =
      existsSync(dir) &&
      readdirSync(dir).some((file) =>
        new RegExp(`^${project.screenshot}\\.(jpe?g|png|webp)$`, 'i').test(file),
      );

    test(`${project.name} shows ${hasShot ? 'its screenshot, sized for the screen' : 'a labelled stand-in'}`, async ({
      browser,
    }) => {
      for (const { width, scale } of [
        { width: 1280, scale: 1 },
        { width: 375, scale: 2 },
        { width: 740, scale: 2 }, // close to the widest single-column layout
      ]) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          deviceScaleFactor: scale,
        });
        const page = await context.newPage();
        await page.goto('/');
        const study = page.getByRole('article', { name: project.name });

        if (!hasShot) {
          const name = `${project.screenshotAlt} (screenshot coming soon)`;
          await expect(study.getByRole('img', { name })).toBeVisible();
          await expect(study.locator('img')).toHaveCount(0);
        } else {
          const img = study.getByRole('img', { name: project.screenshotAlt, exact: true });
          await img.scrollIntoViewIfNeeded();
          await expect
            .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
            .toBe(true);
          const { picked, shown } = await img.evaluate((el: HTMLImageElement) => {
            const source = el.srcset
              .split(', ')
              .map((entry) => entry.trim().split(' '))
              .find(([src]) => new URL(src, location.href).href === el.currentSrc);
            return { picked: parseInt(source?.[1] ?? '0'), shown: el.getBoundingClientRect().width };
          });
          // Sharp enough for the screen, without downloading far more than it needs.
          expect(picked, `image width at ${width}px`).toBeGreaterThanOrEqual(shown * scale);
          expect(picked, `image width at ${width}px`).toBeLessThan(shown * scale * 1.5);
        }
        await context.close();
      }
    });
  }

  test('sits between the process and the offer, on alternating backgrounds', async ({ page }) => {
    await page.goto('/');
    const sections = await page
      .locator('main > section[id]')
      .evaluateAll((els) =>
        els.map((el) => ({ id: el.id, tinted: el.classList.contains('section--subtle') })),
      );
    expect(sections).toEqual([
      { id: 'services', tinted: true },
      { id: 'process', tinted: false },
      { id: 'work', tinted: true },
      { id: 'offer', tinted: false },
      { id: 'pricing', tinted: true },
      { id: 'contact', tinted: false },
    ]);
  });

  test('puts the screenshot beside the story on desktop and above it on a phone', async ({
    page,
  }) => {
    await page.goto('/');
    const study = page.locator('#work .study').first();
    const boxes = async () => ({
      visual: (await study.locator('.study__visual').boundingBox())!,
      body: (await study.locator('.study__body').boundingBox())!,
    });

    await page.setViewportSize({ width: 1280, height: 900 });
    let { visual, body } = await boxes();
    expect(visual.x + visual.width).toBeLessThanOrEqual(body.x);

    await page.setViewportSize({ width: 375, height: 812 });
    ({ visual, body } = await boxes());
    expect(visual.y + visual.height).toBeLessThanOrEqual(body.y);
    expect(visual.x + visual.width).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });

  test('puts the quote under the screenshot on desktop and after the story on a phone', async ({
    page,
  }) => {
    await page.goto('/');
    const study = page.locator('#work .study').filter({ has: page.locator('.study__quote') }).first();
    const boxes = async () => ({
      visual: (await study.locator('.study__visual').boundingBox())!,
      body: (await study.locator('.study__body').boundingBox())!,
      quote: (await study.locator('.study__quote').boundingBox())!,
    });

    for (const width of [1280, 768]) {
      await page.setViewportSize({ width, height: 900 });
      const { visual, body, quote } = await boxes();
      const gap = quote.y - (visual.y + visual.height);
      expect(gap, `gap above the quote at ${width}px`).toBeGreaterThanOrEqual(0);
      expect(gap, `gap above the quote at ${width}px`).toBeLessThan(60);
      expect(quote.x + quote.width).toBeLessThanOrEqual(body.x);
    }

    await page.setViewportSize({ width: 375, height: 812 });
    const { body, quote } = await boxes();
    expect(body.y + body.height).toBeLessThanOrEqual(quote.y);
    expect(quote.x + quote.width).toBeLessThanOrEqual(375);
  });
});

test.describe('services section', () => {
  test('lists every service with personal and business uses', async ({ page }) => {
    await page.goto('/');
    const services = page.locator('#services');

    for (const name of ['Websites', 'Blogs', 'Web apps', 'Mobile apps']) {
      await expect(services.getByRole('heading', { level: 3, name, exact: true })).toBeVisible();
    }
    const rows = services.locator('.svc');
    await expect(rows).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await expect(rows.nth(i).locator('dt')).toHaveText(['Personal', 'Business']);
    }
    // Old two-card grid is gone.
    await expect(services.locator('.card')).toHaveCount(0);
  });

  test('shows the medical portals note', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#services')).toContainText(
      'don’t currently build portals that handle patient or medical records',
    );
  });

  test('web app explainer opens and closes with the keyboard', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('#services .explainer summary');
    const explainer = page.locator('#services .explainer');
    const body = explainer.locator('.explainer__body');

    await expect(toggle).toHaveAccessibleName(
      "What's the difference between a website and a web app?",
    );
    await expect(body).toBeHidden();

    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(body).toBeVisible();
    await expect(body).toContainText('A web app is something they log into and use');

    await page.keyboard.press('Escape');
    await expect(body).toBeHidden();
    await expect(toggle).toBeFocused();

    await page.keyboard.press('Space');
    await expect(body).toBeVisible();
    await page.locator('#services h2').click();
    await expect(body).toBeHidden();
  });

  test('explainer closes when focus leaves it and Escape does not steal focus', async ({
    page,
  }) => {
    await page.goto('/');
    const toggle = page.locator('#services .explainer summary');
    const body = page.locator('#services .explainer__body');

    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(body).toBeVisible();

    // Moving focus elsewhere closes it.
    const name = page.getByLabel('Name');
    await name.focus();
    await expect(body).toBeHidden();

    // Escape from another control leaves focus where it is.
    await page.keyboard.press('Escape');
    await expect(name).toBeFocused();
  });

  test('open explainer is not covered by other content', async ({ page }) => {
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.locator('#services .explainer summary').click();
      const body = page.locator('#services .explainer__body');
      await expect(body).toBeVisible();
      await body.scrollIntoViewIfNeeded();

      // Whatever is on top at the explainer's corners and centre must be the
      // explainer itself.
      const covered = await body.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const points = [
          [r.left + 4, r.top + 4],
          [r.right - 4, r.top + 4],
          [r.left + r.width / 2, r.top + r.height / 2],
          [r.left + 4, r.bottom - 4],
          [r.right - 4, r.bottom - 4],
        ];
        return points.filter(([x, y]) => !el.contains(document.elementFromPoint(x, y)));
      });
      expect(covered, `covered points at ${width}px`).toEqual([]);
    }
  });

  test('explainer fits on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.locator('#services .explainer summary').click();
    const box = await page.locator('#services .explainer__body').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });
});

test.describe('process timeline', () => {
  test('shows four steps with friendly time cues', async ({ page }) => {
    await page.goto('/');
    const steps = page.locator('#process .timeline > li');
    await expect(steps).toHaveCount(4);
    await expect(steps.locator('.step__when')).toHaveText([
      'Day one',
      'The weeks after',
      'Launch day',
      'From then on',
    ]);
    await expect(steps.locator('h3')).toHaveText([
      'Let’s talk',
      'The fun part',
      'Go live!',
      'After launch, your call',
    ]);
    // The old card grid is gone.
    await expect(page.locator('#process .card')).toHaveCount(0);
  });

  test('offers template and custom paths with timeframes', async ({ page }) => {
    await page.goto('/');
    const paths = page.locator('#process .path');
    await expect(paths).toHaveCount(2);
    await expect(paths.nth(0)).toContainText('Start from a template');
    await expect(paths.nth(0)).toContainText('About 1–2 weeks');
    await expect(paths.nth(1)).toContainText('Go custom');
    await expect(paths.nth(1)).toContainText('Usually 4–8 weeks');
  });

  test('explains app store submission on launch', async ({ page }) => {
    await page.goto('/');
    const note = page.getByRole('complementary', { name: 'Building a mobile app?' });
    await expect(note).toBeVisible();
    await expect(note).toContainText('App Store and Google Play review');
  });

  test('says hosting and domain fees are separate on launch', async ({ page }) => {
    await page.goto('/');
    const launch = page.locator('#process .timeline > li').filter({ hasText: 'Go live!' });
    await expect(launch).toContainText('Hosting and domain fees aren’t included.');
    await expect(launch).toContainText('Pay the providers directly, or have us handle it');
    await expect(launch).toContainText('we’ll just need those fees before we go live');
  });

  test('offers paid training for websites and blogs after launch', async ({ page }) => {
    await page.goto('/');
    const after = page
      .locator('#process .timeline > li')
      .filter({ hasText: 'After launch, your call' });
    await expect(after).toContainText(
      'for websites and blogs, take our 30-minute training ($50, one time)',
    );
  });

  test('timeline fits on a phone with the line beside the markers', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);

    const first = page.locator('#process .timeline > li').first();
    const marker = await first.locator('.step__marker').boundingBox();
    const line = await first.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.left + parseFloat(getComputedStyle(el, '::before').left);
    });
    // The dashed line runs through the middle of the marker.
    expect(Math.abs(line - (marker!.x + marker!.width / 2))).toBeLessThan(3);
  });
});

test.describe('founding offer', () => {
  test('shows the deal, live spot count, CTA and fine print', async ({ page }) => {
    await page.goto('/');
    const offer = page.locator('#offer');
    await expect(offer.locator('.eyebrow')).toHaveText('Founding clients');
    await expect(offer.locator('.offer__deal')).toHaveText('20% off');
    await expect(offer).toContainText('Our first ten projects get 20% off the final price.');
    await expect(offer.locator('.offer__count')).toHaveText(
      `${spotsLeft(OFFER)} of ${OFFER.spotsTotal} spots open`,
    );
    const cta = offer.getByRole('link', { name: 'Claim a spot' });
    await expect(cta).toHaveAttribute('href', '#contact');
    await expect(offer.locator('.offer__fine li')).toHaveText(OFFER.finePrint);
    // The old placeholder project cards are gone.
    await expect(page.locator('a.card--link')).toHaveCount(0);
  });

  test('punch card stamps claimed spots and is decorative', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('#offer .punch');
    await expect(card).toHaveAttribute('aria-hidden', 'true');
    await expect(card.locator('.punch__spot')).toHaveCount(OFFER.spotsTotal);
    await expect(card.locator('.punch__spot--taken')).toHaveCount(OFFER.spotsTaken);
    await expect(card).toContainText(`Valid until ${OFFER.endsOnLabel}`);
  });

  test('Claim a spot ticks the founding checkbox on the contact form', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-01T12:00:00') });
    await page.goto('/');
    const box = page.locator('#contact-form').getByLabel(CONTACT.founding.label);
    await expect(box).not.toBeChecked();
    await page.getByRole('link', { name: 'Claim a spot' }).click();
    await expect(page).toHaveURL(/#contact$/);
    await expect(box).toBeChecked();
  });

  test('nav and hero point to the offer', async ({ page }) => {
    await page.goto('/');
    // Header links are root-relative ("/#offer") so they also work from the 404 page.
    await expect(page.getByRole('link', { name: 'Founding offer' }).first()).toHaveAttribute(
      'href',
      /#offer$/,
    );
    await expect(page.getByRole('link', { name: 'See our founding offer' })).toHaveAttribute(
      'href',
      '#offer',
    );
    await expect(page.getByRole('link', { name: /our projects/i })).toHaveCount(0);
  });

  test('stays open through the last day', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-31T23:30:00') });
    await page.goto('/');
    await expect(page.locator('#offer .punch')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Claim a spot' })).toBeVisible();
  });

  test('switches to the thank-you state after the end date', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-02-01T09:00:00') });
    await page.goto('/');
    const offer = page.locator('#offer');
    await expect(
      offer.getByRole('heading', { level: 2, name: OFFER.closed.heading }),
    ).toBeVisible();
    await expect(offer).toContainText(OFFER.closed.text);
    await expect(offer.getByRole('link', { name: OFFER.closed.cta })).toHaveAttribute(
      'href',
      '#contact',
    );
    await expect(offer.locator('.punch')).toHaveCount(0);
    await expect(offer.getByRole('link', { name: 'Claim a spot' })).toHaveCount(0);
    // The contact form drops its founding checkbox too.
    await expect(page.locator('#contact-form [data-founding]')).toHaveCount(0);
    await expect(page.getByLabel(CONTACT.founding.label)).toHaveCount(0);
    await expect(offer).not.toContainText('20% off');
  });

  test('offer rules: closes when sold out or after the end date', () => {
    const base = { spotsTotal: 10, spotsTaken: 0, endsOn: '2027-01-31' };
    const before = new Date('2027-01-31T12:00:00');
    const after = new Date('2027-02-01T00:00:01');
    expect(isOfferOpen(base, before)).toBe(true);
    expect(isOfferOpen(base, after)).toBe(false);
    expect(isOfferOpen({ ...base, spotsTaken: 9 }, before)).toBe(true);
    expect(isOfferOpen({ ...base, spotsTaken: 10 }, before)).toBe(false);
    expect(spotsLeft({ ...base, spotsTaken: 12 })).toBe(0);
  });
});

test.describe('pricing', () => {
  const usd = (n: number) => '$' + n.toLocaleString('en-US');
  const founding = (n: number) => Math.round((n * (100 - OFFER.discount)) / 100);

  test('lists template and custom prices from the data', async ({ page }) => {
    await page.goto('/');
    const pricing = page.locator('#pricing');
    for (const [title, group] of [
      ['Templates', PRICING.templates],
      ['Custom', PRICING.custom],
    ] as const) {
      const block = pricing.getByRole('region', { name: title });
      await expect(block).toContainText(group.time);
      const lines = block.locator('.receipt__lines:not(.receipt__lines--extra) > .line');
      await expect(lines).toHaveCount(group.items.length);
      for (const [i, item] of group.items.entries()) {
        await expect(lines.nth(i).locator('.line__name')).toHaveText(item.name);
        const expected =
          item.from !== undefined
            ? `from ${usd(item.from)}`
            : `usually ${usd(item.min!)}–${usd(item.max!)}`;
        await expect(lines.nth(i).locator('.line__price')).toContainText(expected);
      }
    }
  });

  test('shows founding prices while the offer is open', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-01T12:00:00') });
    await page.goto('/');
    const templates = page.locator('#pricing').getByRole('region', { name: 'Templates' });
    const tags = templates.locator('.receipt__lines:not(.receipt__lines--extra) .line__founding');
    await expect(tags).toHaveCount(PRICING.templates.items.length);
    for (const [i, item] of PRICING.templates.items.entries()) {
      await expect(tags.nth(i)).toContainText(usd(founding(item.from!)));
    }
    // Extra pages get a founding price per page too.
    const extraTags = templates.locator('.receipt__lines--extra .line__founding');
    const extras = PRICING.templates.extraPages.items;
    await expect(extraTags).toHaveCount(extras.length);
    for (const [i, item] of extras.entries()) {
      await expect(extraTags.nth(i)).toContainText(`founding ${usd(founding(item.each!))} each`);
    }
    await expect(page.locator('#pricing')).toContainText(PRICING.foundingCustomNote);
    // Reads as one phrase: "from $500, founding $400".
    const first = PRICING.templates.items[0].from!;
    const escape = (t: string) => t.replace(/[$.]/g, '\\$&');
    await expect(templates.locator('.line__price').first()).toHaveText(
      new RegExp(`from ${escape(usd(first))}\\s*, founding ${escape(usd(founding(first)))}`),
    );
  });

  test('lists extra page prices under templates, from the data', async ({ page }) => {
    await page.goto('/');
    const templates = page.locator('#pricing').getByRole('region', { name: 'Templates' });
    const { extraPages } = PRICING.templates;
    await expect(templates.getByRole('heading', { level: 4, name: extraPages.title })).toBeVisible();
    const lines = templates.locator('.receipt__lines--extra > .line');
    await expect(lines).toHaveCount(extraPages.items.length);
    for (const [i, item] of extraPages.items.entries()) {
      await expect(lines.nth(i).locator('.line__name')).toHaveText(item.name);
      await expect(lines.nth(i).locator('.line__price')).toContainText(`${usd(item.each!)} each`);
    }
    // The prices agreed for #46: $100 for a new page, $60 for one reusing a layout.
    expect(extraPages.items.map((item) => item.each)).toEqual([100, 60]);
  });

  test('lists the website revamp under custom, with what it is', async ({ page }) => {
    await page.goto('/');
    const custom = page.locator('#pricing').getByRole('region', { name: 'Custom' });
    const revamp = custom.locator('.line').filter({ hasText: 'Website revamp' });
    await expect(revamp).toHaveCount(1);
    await expect(revamp.locator('.line__price')).toContainText('usually $800–$2,500');
    await expect(revamp.locator('.line__text')).toContainText('Squarespace');
    // Custom ranges don't get a per-line founding price; the note covers them.
    await expect(revamp.locator('.line__founding')).toHaveCount(0);
  });

  test('drops founding prices after the offer ends', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-02-01T09:00:00') });
    await page.goto('/');
    const pricing = page.locator('#pricing');
    await expect(pricing.locator('[data-founding]')).toHaveCount(0);
    await expect(pricing).not.toContainText('founding');
    await expect(pricing).toContainText('from $500');
  });

  test('lists care plans, the training and the fine print', async ({ page }) => {
    await page.goto('/');
    const care = page.locator('#pricing').getByRole('region', { name: 'Care plans' });
    await expect(care).toContainText('Websites & blogs');
    await expect(care).toContainText('$39/month');
    await expect(care).toContainText('Web & mobile apps');
    await expect(care).toContainText('$99/month');
    await expect(care).toContainText('30-minute CMS training');
    await expect(care).toContainText('$50, one time');
    await expect(page.locator('#pricing .receipt__notes li')).toHaveText(PRICING.notes);
    await expect(page.locator('#pricing')).toContainText(
      'Prices don’t include hosting, domain or app store fees',
    );
    await expect(page.locator('#pricing')).toContainText('Netlify’s Personal plan, currently $9/month');
    await expect(page.locator('#pricing')).toContainText('badge to new public sites');
  });

  test('has a nav link and fits on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.locator('a[href$="#pricing"]').first()).toBeAttached();
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
    const box = await page.locator('#pricing .receipt').boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  });
});

test.describe('light and dark themes', () => {
  /** Changes the system theme and waits until the page has handled the change event. */
  async function setSystemTheme(page: Page, scheme: 'light' | 'dark') {
    type Probe = { themeChanged?: Promise<void> };
    // Listen first, so the change event can't fire before we're waiting for it.
    await page.evaluate(() => {
      (window as Probe).themeChanged = new Promise((resolve) =>
        window
          .matchMedia('(prefers-color-scheme: dark)')
          .addEventListener('change', () => setTimeout(resolve, 0), { once: true }),
      );
    });
    await page.emulateMedia({ colorScheme: scheme });
    await page.evaluate(() => (window as Probe).themeChanged);
  }

  test('follows the system preference on first visit', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.emulateMedia({ colorScheme: 'light' });
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('toggle switches theme, updates its label and remembers the choice', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const html = page.locator('html');
    const bodyBg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await expect(html).toHaveAttribute('data-theme', 'light');
    const lightBg = await bodyBg();

    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
    expect(await bodyBg()).not.toBe(lightBg);

    // The choice survives a reload, even though the system preference is still light.
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'dark');
  });

  test('toggle is keyboard accessible', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Switch to dark theme' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('a saved choice beats the system preference, both ways', async ({ page }) => {
    for (const [saved, system] of [
      ['light', 'dark'],
      ['dark', 'light'],
    ] as const) {
      await page.emulateMedia({ colorScheme: system });
      await page.goto('/');
      await page.evaluate((theme) => localStorage.setItem('theme', theme), saved);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', saved);
    }
  });

  test('follows live system-theme changes until a theme is picked', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');

    // No choice yet: the page and the toggle's label follow the system.
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).toHaveAttribute('data-theme', 'light');

    // Once they click, the system no longer overrides them.
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await setSystemTheme(page, 'dark');
    await setSystemTheme(page, 'light');
    await expect(html).toHaveAttribute('data-theme', 'dark');
  });

  test('a saved choice is not overridden by live system changes', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('theme', 'light'));
    await page.reload();
    await setSystemTheme(page, 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('no flash: the theme is set before the page body renders', async ({ page }) => {
    // A probe script right after <body> records data-theme as the parser reaches
    // the body, before anything in it can paint. Its hash is added to the page's
    // CSP so the policy lets it run.
    const probe = "window.themeAtBody = document.documentElement.getAttribute('data-theme');";
    const probeHash = createHash('sha256').update(probe).digest('base64');
    await page.route((url) => url.pathname === '/', async (route) => {
      const response = await route.fetch();
      const html = (await response.text())
        .replace("script-src 'self'", `script-src 'self' 'sha256-${probeHash}'`)
        .replace('<body>', `<body><script>${probe}</script>`);
      await route.fulfill({ response, body: html });
    });
    const themeAtBody = () =>
      page.evaluate(() => (window as unknown as { themeAtBody: string | null }).themeAtBody);

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    expect(await themeAtBody()).toBe('dark');

    // A saved light choice is applied just as early, even with a dark system.
    await page.evaluate(() => localStorage.setItem('theme', 'light'));
    await page.reload();
    expect(await themeAtBody()).toBe('light');
  });

  test('still works when localStorage is blocked', async ({ page }) => {
    const errors = trackErrors(page);
    // Private modes and strict privacy settings throw on any localStorage access.
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Storage is blocked', 'SecurityError');
        },
      });
    });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toBeVisible();
    // The click counts as a choice for this visit even though it can't be saved.
    await setSystemTheme(page, 'light');
    await setSystemTheme(page, 'dark');
    await expect(html).toHaveAttribute('data-theme', 'light');
    expect(errors).toEqual([]);
  });

  test('toggle shows a focus ring when reached with the keyboard', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('#theme-toggle');
    // Tab through the header until the toggle has focus.
    for (let i = 0; i < 20 && !(await toggle.evaluate((el) => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab');
    }
    await expect(toggle).toBeFocused();
    const outline = await toggle.evaluate((el) => {
      const s = getComputedStyle(el);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
    });
    expect(outline.style).toBe('solid');
    expect(outline.width).toBeGreaterThanOrEqual(2);
  });

  test('shows the moon in light theme and the sun in dark theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const toggle = page.locator('#theme-toggle');
    await expect(toggle.locator('.icon-moon')).toBeVisible();
    await expect(toggle.locator('.icon-sun')).toBeHidden();

    await toggle.click();
    await expect(toggle.locator('.icon-sun')).toBeVisible();
    await expect(toggle.locator('.icon-moon')).toBeHidden();
  });
});

test.describe('theme toggle without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('is hidden, since it could not switch the theme', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
    await expect(page.locator('#theme-toggle')).toBeHidden();
  });
});

test.describe('layout and design', () => {
  test('header nav stays on one line and never overflows', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const links = page.locator('#main-nav > ul > li > a, #more-toggle');
    const menuButton = page.getByRole('button', { name: 'Menu' });
    for (const width of [375, 667, 768, 992, 993, 1024, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      const layout = await page.evaluate(() => {
        const inner = document.querySelector('.header__inner')!;
        return {
          overflow: inner.scrollWidth - inner.clientWidth,
          docWidth: document.documentElement.scrollWidth,
          tallest: Math.max(
            ...[...document.querySelectorAll('.header nav a')].map(
              (a) => a.getBoundingClientRect().height,
            ),
          ),
        };
      });
      expect(layout.overflow, `header overflow at ${width}px`).toBeLessThanOrEqual(0);
      expect(layout.docWidth, `page width at ${width}px`).toBeLessThanOrEqual(width);
      if (width > 992) {
        // Full nav on one line from 993px up (no "What we / do" wrapping), no menu button.
        await expect(menuButton, `menu button at ${width}px`).toBeHidden();
        for (const link of await links.all()) await expect(link).toBeVisible();
        expect(layout.tallest, `link height at ${width}px`).toBeLessThan(30);
      } else {
        // Below that, the links sit behind the menu button until it's opened.
        await expect(menuButton, `menu button at ${width}px`).toBeVisible();
        for (const link of await links.all()) await expect(link).toBeHidden();
      }
    }
  });

  test('sections have no illustrations, only small icons', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    // The client's color swatches in the Work section aren't an illustration.
    const widths = await page
      .locator('main section svg:not(.study__palette)')
      .evaluateAll((svgs) => svgs.map((svg) => svg.getBoundingClientRect().width));
    expect(widths.length).toBeGreaterThan(0); // the heading ticks
    expect(Math.max(...widths)).toBeLessThan(100);
  });

  test('no horizontal scroll on a phone, and the check stays beside "doable."', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      tickTop: document.querySelector('.hero .headline-anim__tick')!.getBoundingClientRect().top,
      wordTop: document.querySelector('.hero .nowrap .w')!.getBoundingClientRect().top,
    }));
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth);
    expect(Math.abs(layout.tickTop - layout.wordTop)).toBeLessThan(30);
  });

  test('buttons, cards, tags and form fields have sharp corners', async ({ page }) => {
    await page.goto('/');
    // Only visible elements: the form also has hidden inputs (access key, honeypot)
    // that aren't styled, so a bare `input` selector would test the wrong thing.
    const selectors = [
      '.btn',
      '.card',
      '.tag',
      'input[type="text"]',
      'input[type="email"]',
      'select',
      'textarea',
      '.theme-toggle',
    ];
    const radii = await page.evaluate(
      (sels) =>
        sels.map((sel) => {
          const el = document.querySelector(sel);
          return { sel, radius: el ? getComputedStyle(el).borderRadius : 'missing' };
        }),
      selectors,
    );
    for (const { sel, radius } of radii) {
      expect(radius, `border-radius of ${sel}`).toBe('0px');
    }
  });
});

test.describe('More dropdown', () => {
  test('opens on click and lists its pages', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: NAV_MORE.label });
    const links = page.locator('#more-list a');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(links.first()).toBeHidden();

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(links).toHaveText(NAV_MORE.items.map((item) => item.label));
    const box = (await page.locator('#more-list').boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(1280);

    await links.first().click();
    await expect(page).toHaveURL(/\/faq\/?$/);
    await expect(page.locator('#more-list a[aria-current="page"]')).toHaveText('FAQ');
  });

  test('works with the keyboard: Enter opens, Escape closes and returns focus', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: NAV_MORE.label });
    const first = page.locator('#more-list a').first();
    await toggle.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(first).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('closes when clicking or tabbing elsewhere', async ({ page }) => {
    await page.goto('/');
    const toggle = page.getByRole('button', { name: NAV_MORE.label });
    const last = page.locator('#more-list a').last();
    await toggle.click();
    await expect(last).toBeVisible();
    await page.mouse.click(200, 500);
    await expect(last).toBeHidden();

    await toggle.click();
    await last.focus();
    await page.keyboard.press('Tab');
    await expect(last).toBeHidden();
  });

  test('its links are listed in the phone menu, without a second dropdown', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.locator('#more-toggle')).toBeHidden();
    for (const item of NAV_MORE.items) {
      await expect(page.locator('#more-list').getByRole('link', { name: item.label })).toBeVisible();
    }
  });
});

test.describe('More dropdown without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('its links show in the nav', async ({ page }) => {
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await expect(page.locator('#more-toggle')).toBeHidden();
      await expect(page.locator('#more-list a').first()).toBeVisible();
    }
  });
});

test.describe('mobile menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
  });

  test('opens every nav link and goes to the section picked', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Menu' });
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toHaveAttribute('aria-controls', 'main-nav');

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    for (const item of NAV) {
      const link = nav.getByRole('link', { name: item.label });
      await expect(link).toBeVisible();
      // Comfortable tap targets.
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);

    await nav.getByRole('link', { name: 'Pricing' }).click();
    await expect(page).toHaveURL(/#pricing$/);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(nav.getByRole('link', { name: 'Pricing' })).toBeHidden();
    await expect(page.locator('#pricing')).toBeInViewport();
  });

  test('closes with Escape and returns focus to the button', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Menu' });
    await button.click();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: NAV[0].label })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
  });

  test('closes when tapping outside the header', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Menu' });
    await button.click();
    await page.mouse.click(180, 700);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('shows the full nav again when the window gets wider', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Menu' });
    await button.click();
    await page.setViewportSize({ width: 1280, height: 812 });
    await expect(button).toBeHidden();
    await expect(page.locator('#menu-toggle')).toHaveAttribute('aria-expanded', 'false');
    for (const item of NAV) {
      await expect(page.locator('.header nav').getByRole('link', { name: item.label })).toBeVisible();
    }
  });
});

test.describe('mobile menu on a short screen', () => {
  test('scrolls, so the last link can be reached', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 360 }); // a phone on its side
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu' }).click();
    const panel = (await page.locator('#main-nav').boundingBox())!;
    expect(panel.y + panel.height).toBeLessThanOrEqual(360);

    const last = page.locator('#more-list a').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    await last.click();
    await expect(page).toHaveURL(/\/faq\/?$/);
  });
});

test.describe('mobile menu without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('still shows every nav link on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.locator('.menu-toggle')).toBeHidden();
    for (const item of NAV) {
      await expect(page.locator('.header nav').getByRole('link', { name: item.label })).toBeVisible();
    }
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });
});

test.describe('faq page', () => {
  test('shows every question and answer from the data, without errors', async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto('/faq');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(FAQ.title);
    await expect(page.getByRole('heading', { level: 1, name: FAQ.heading })).toBeAttached();
    await expect(page.locator('h1')).toHaveCount(1);

    for (const group of FAQ.groups) {
      const section = page.getByRole('region', { name: group.title });
      await expect(section.locator('summary h3')).toHaveText(group.items.map(({ q }) => q));
      await expect(section.locator('details p')).toHaveText(group.items.map(({ a }) => a));
    }
    expect(errors).toEqual([]);
  });

  test('prices and timelines match the price list', async ({ page }) => {
    await page.goto('/faq');
    const main = page.locator('main');
    const revamp = PRICING.custom.items.find((item) => item.name === 'Website revamp')!;
    for (const text of [
      'takes about 1–2 weeks',
      'Custom work usually takes 4–8 weeks',
      'a website revamp takes about 2–4 weeks',
      `from $${PRICING.care.plans[0].price}/month`,
      `$${PRICING.care.plans[1].price}/month care plan`,
      `$${PRICING.care.diy.price}, one time`,
      ...PRICING.templates.extraPages.items.map((item) => `$${item.each}`),
      `$${revamp.min!.toLocaleString('en-US')}–$${revamp.max!.toLocaleString('en-US')}`,
    ]) {
      await expect(main).toContainText(text);
    }
  });

  test('answers open and close with the keyboard', async ({ page }) => {
    await page.goto('/faq');
    const item = page.locator('.faq-item').first();
    const answer = item.locator('p');
    await expect(answer).toBeHidden();
    await item.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(answer).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(answer).toBeHidden();
  });

  test('jump links go to each section', async ({ page }) => {
    await page.goto('/faq');
    const jump = page.getByRole('navigation', { name: 'FAQ sections' });
    await expect(jump.getByRole('link')).toHaveCount(FAQ.groups.length);
    for (const group of FAQ.groups) {
      await jump.getByRole('link', { name: group.title }).click();
      await expect(page).toHaveURL(new RegExp(`#${group.id}$`));
      await expect(page.locator(`#${group.id}`)).toBeInViewport();
    }
  });

  test('is linked from the footer, the pricing section and the sitemap', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    const footer = page.getByRole('navigation', { name: 'Footer' });
    await expect(footer.getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq');
    await page.locator('#pricing').getByRole('link', { name: 'Read our FAQ' }).click();
    await expect(page).toHaveURL(/\/faq\/?$/);
    expect(await (await request.get('/sitemap-0.xml')).text()).toContain('hidoable.com/faq/');
  });

  test('has no horizontal scroll on a phone, even with every answer open', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/faq');
    await page
      .locator('details')
      .evaluateAll((els) => els.forEach((el) => el.setAttribute('open', '')));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});

test.describe('faq page without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('jump links leave the heading clear of the header on a phone', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); // jump at once, no smooth scroll
    await page.setViewportSize({ width: 375, height: 700 });
    for (const group of FAQ.groups) {
      await page.goto('/faq');
      await page
        .getByRole('navigation', { name: 'FAQ sections' })
        .getByRole('link', { name: group.title })
        .click();
      const heading = page.locator(`#${group.id} h2`);
      await expect(heading).toBeInViewport({ ratio: 1 });
      const header = (await page.locator('.header').boundingBox())!;
      const title = (await heading.boundingBox())!;
      expect(title.y, `${group.title} heading`).toBeGreaterThanOrEqual(header.y + header.height);
    }
  });

  test('answers still open', async ({ page }) => {
    await page.goto('/faq');
    const item = page.locator('.faq-item').first();
    await item.locator('summary').click();
    await expect(item.locator('p')).toBeVisible();
  });
});

test.describe('about page', () => {
  test('renders the team in order, founder first, without errors', async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto('/about');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(ABOUT.title);
    await expect(page.getByRole('heading', { level: 1, name: ABOUT.heading })).toBeAttached();

    const names = page.locator('.profile__name');
    await expect(names).toHaveCount(TEAM.length);
    for (const [i, member] of TEAM.entries()) {
      await expect(names.nth(i)).toContainText(member.name);
    }
    await expect(names.first()).toContainText('Kala Severe');
    expect(errors).toEqual([]);
  });

  test('every profile shows a photo, role, skills, credentials, bio and Q&A', async ({ page }) => {
    await page.goto('/about');
    for (const member of TEAM) {
      const profile = page.getByRole('article', { name: member.name });
      await expect(profile).toBeVisible();
      // A real photo or the initials stand-in, either way with an accessible name.
      await expect(profile.getByRole('img', { name: new RegExp(member.photoAlt) })).toBeVisible();
      await expect(profile.getByText(member.role, { exact: true })).toBeVisible();
      const skills = profile.getByRole('list', { name: 'Skills' }).getByRole('listitem');
      await expect(skills).toHaveCount(member.skills.length);
      if (member.education.length) {
        await expect(profile.getByRole('heading', { name: 'Education' })).toBeVisible();
      }
      if (member.certifications.length) {
        await expect(profile.getByRole('heading', { name: 'Certifications' })).toBeVisible();
      }
      // The bio is optional: an empty list leaves it out.
      if (member.bio.length) {
        await expect(profile.getByText(member.bio[0])).toBeVisible();
      } else {
        await expect(profile.locator('.profile__bio')).toHaveCount(0);
      }
      const firstName = member.name.split(' ')[0];
      await expect(profile.getByRole('heading', { name: `Q&A with ${firstName}` })).toBeVisible();
      await expect(profile.locator('dt')).toHaveCount(member.qa.length);
      // LinkedIn icon only when a profile URL is set.
      await expect(profile.getByRole('link', { name: /LinkedIn/ })).toHaveCount(member.linkedin ? 1 : 0);
    }
  });

  test('rows alternate sides on desktop and stack on a phone', async ({ page }) => {
    const sides = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.profile')].map((row) => {
          const photo = row.querySelector('.profile__photo')!.getBoundingClientRect();
          const body = row.querySelector('.profile__body')!.getBoundingClientRect();
          return { photoLeft: photo.left < body.left, photoAbove: photo.bottom <= body.top };
        }),
      );

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/about');
    const desktop = await sides();
    desktop.forEach((row, i) => expect(row.photoLeft, `row ${i} photo side`).toBe(i % 2 === 0));
    // Desktop photos are full size (18rem) and stay in view while scrolling.
    const photoStyles = await page.evaluate(() =>
      [...document.querySelectorAll('.profile__photo')].map((el) => {
        const style = getComputedStyle(el);
        return { position: style.position, maxWidth: style.maxWidth };
      }),
    );
    for (const style of photoStyles) expect(style).toEqual({ position: 'sticky', maxWidth: '288px' });

    await page.setViewportSize({ width: 375, height: 812 });
    const phone = await sides();
    phone.forEach((row, i) => expect(row.photoAbove, `row ${i} photo above`).toBe(true));
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(375);
  });

  test('header and footer link to it, and the header marks it as the current page', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(page.getByRole('navigation', { name: 'Footer' }).getByRole('link', { name: 'About us' }))
      .toHaveAttribute('href', '/about');
    await expect(nav.getByRole('link', { name: 'About' })).not.toHaveAttribute('aria-current');

    await nav.getByRole('link', { name: 'About' }).click();
    await expect(page).toHaveURL(/\/about\/?$/);
    await expect(nav.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
    // Section links still lead back to the home page.
    await expect(nav.getByRole('link', { name: 'Pricing' })).toHaveAttribute('href', '/#pricing');
  });

  test('ends with a call to action that goes to the contact form', async ({ page }) => {
    await page.goto('/about');
    await page.getByRole('link', { name: 'Start a project' }).click();
    await expect(page).toHaveURL(/\/#contact$/);
    await expect(page.locator('#contact')).toBeInViewport();
  });

  test('photos sit still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/about');
    const transforms = await page.evaluate(() =>
      [...document.querySelectorAll('.profile__photo')].map((el) => getComputedStyle(el).transform),
    );
    for (const t of transforms) expect(t).toBe('none');
  });

  for (const blockInlineStyles of [false, true]) {
    test(`photos keep their crop${blockInlineStyles ? ' where the CSP blocks inline styles' : ''}`, async ({
      page,
    }) => {
      if (blockInlineStyles) {
        // Browsers without style-src-attr support (e.g. Safari before 15.4) block
        // style="" attributes. Drop that exception to act like one.
        await page.route((url) => url.pathname.startsWith('/about'), async (route) => {
          const response = await route.fetch();
          const html = (await response.text()).replace("style-src-attr 'unsafe-inline';", '');
          await route.fulfill({ response, body: html });
        });
      }
      await page.goto('/about/');
      const photos = page.locator('img.profile__img');
      // Only members with a photo file render an <img>; stand-ins have no crop.
      expect(await photos.count()).toBeGreaterThan(0);
      for (const img of await photos.all()) {
        const alt = await img.getAttribute('alt');
        const member = TEAM.find((m) => m.photoAlt === alt);
        expect(member, `profile for "${alt}"`).toBeTruthy();
        // No inline style, so nothing for a CSP to block.
        expect(await img.getAttribute('style')).toBeNull();
        await expect(img).toHaveCSS('object-position', `50% ${member!.photoFocus ?? 50}%`);
      }
    });
  }
});

// One page per person, named after their photo, matching the About page.
for (const { name, role, photo } of TEAM) {
  test.describe(`email signature: ${name}`, () => {
    const signaturePage = new URL(`../docs/email-signature/${photo}.html`, import.meta.url).href;

    // The signature points at the live site; use this build's images instead.
    test.beforeEach(async ({ page, request }) => {
      await page.route('https://hidoable.com/email/*', async (route) => {
        const response = await request.get(new URL(route.request().url()).pathname);
        await route.fulfill({
          status: response.status(),
          contentType: response.headers()['content-type'],
          body: await response.body(),
        });
      });
    });

    test('its images are on the site, at the addresses sent emails use', async ({ page }) => {
      await page.goto(signaturePage);
      const images = page.locator('#signature img');
      await expect(images).toHaveCount(2);
      for (const img of await images.all()) {
        await expect
          .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
          .toBeGreaterThan(0);
      }
    });

    test('the button copies the signature with its links and images', async ({ page }) => {
      await page.goto(signaturePage);
      // Read what lands on the clipboard by pasting it into an editable box, like
      // an email app's signature field.
      await page.getByRole('button', { name: 'Copy signature' }).click();
      await expect(page.getByRole('status')).toContainText('Copied');
      await page.evaluate(() => {
        const box = document.createElement('div');
        box.id = 'paste';
        box.contentEditable = 'true';
        document.body.append(box);
        box.focus();
      });
      await page.keyboard.press('ControlOrMeta+V');
      const pasted = page.locator('#paste');
      await expect(pasted).toContainText(name);
      await expect(pasted).toContainText(role);
      await expect(pasted.locator(`img[src="https://hidoable.com/email/${photo}.png"]`)).toHaveCount(1);
      await expect(
        pasted.locator('a[href^="https://hidoable.com"] img[src="https://hidoable.com/email/doable-logo.png"]'),
      ).toHaveCount(1);
    });

    test('explains how to copy by hand when the browser refuses', async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(document, 'execCommand', { value: () => false });
      });
      await page.goto(signaturePage);
      await page.getByRole('button', { name: 'Copy signature' }).click();
      await expect(page.getByRole('status')).toContainText('Press Ctrl+C');
      // The signature is left selected, ready for the shortcut.
      expect(await page.evaluate(() => getSelection()?.toString())).toContain(name);
    });
  });
}
