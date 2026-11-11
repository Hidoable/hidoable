import { test, expect, type Page } from '@playwright/test';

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

/** Names of the hero's CSS animations currently attached to the document. */
function heroAnimationNames(page: Page) {
  return page.evaluate(() =>
    document
      .getAnimations()
      .map((a) => (a as CSSAnimation).animationName)
      .filter((name) => name?.startsWith('hero-')),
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

    for (const id of ['services', 'work', 'process', 'contact']) {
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

  test('favicon is served', async ({ request }) => {
    const res = await request.get('/favicon.svg');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('svg');
  });

  test('unknown pages show the 404 page', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back home' })).toBeVisible();
  });

  test('contact form fields are labelled', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('What do you need?')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send message' })).toBeVisible();
  });
});

test.describe('hero animation', () => {
  test('plays on landing and ends fully visible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');

    const names = await heroAnimationNames(page);
    for (const name of ['headline-rise', 'headline-swipe', 'headline-pop', 'headline-draw', 'content-fade']) {
      expect(names).toContain(name);
    }

    // Wait for every animation to finish, then check the final state.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    const end = await page.evaluate(() => {
      const css = (sel: string) => getComputedStyle(document.querySelector(sel)!);
      return {
        words: [...document.querySelectorAll('.hero .w')].map((w) => getComputedStyle(w).opacity),
        highlight: css('.hero .hl').backgroundSize,
        tick: css('.hero .headline-anim__tick').opacity,
        tickStroke: css('.hero .headline-anim__tick path').strokeDashoffset,
        lead: css('.hero__lead').opacity,
        cta: css('.hero__cta').opacity,
      };
    });
    expect(end.words.length).toBeGreaterThan(0);
    expect(end.words.every((o) => o === '1')).toBe(true);
    expect(end.highlight).toBe('100% 38%');
    expect(end.tick).toBe('1');
    expect(end.tickStroke).toBe('0px');
    expect(end.lead).toBe('1');
    expect(end.cta).toBe('1');
  });

  test('is skipped with reduced motion and everything shows immediately', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    expect(await heroAnimationNames(page)).toEqual([]);
    const opacities = await page.evaluate(() =>
      ['.hero .w', '.hero .headline-anim__tick', '.hero__lead', '.hero__cta'].flatMap((sel) =>
        [...document.querySelectorAll(sel)].map((el) => getComputedStyle(el).opacity),
      ),
    );
    expect(opacities.every((o) => o === '1')).toBe(true);
  });
});

test.describe('light and dark themes', () => {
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
});

test.describe('layout and design', () => {
  test('section illustrations render, are decorative, and fit on a phone', async ({ page }) => {
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      for (const id of ['services', 'work', 'process', 'contact']) {
        const illo = page.locator(`#${id} svg.illo`);
        await expect(illo, `illustration in #${id} at ${width}px`).toBeVisible();
        await expect(illo).toHaveAttribute('aria-hidden', 'true');
        const box = await illo.boundingBox();
        expect(box!.width).toBeGreaterThan(150);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      }
    }
  });

  test('no horizontal scroll on a phone, and the check stays beside "doable."', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      tickTop: document.querySelector('.hero__tick')!.getBoundingClientRect().top,
      wordTop: document.querySelector('.hero .hl')!.getBoundingClientRect().top,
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
