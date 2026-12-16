// Scripts that must run inline, before first paint, so they can't be bundled.
// Astro's CSP hashes the scripts it bundles but not inline ones, so
// astro.config.mjs hashes these exact strings and adds them to script-src.
// Pages print them with <script is:inline set:html={...} />. Change a script
// here and its hash follows; edit the printed copy anywhere else and the
// browser blocks it (the security tests catch that).

/** Sets data-theme before first paint, so there is no flash of the wrong theme. */
export const THEME_INIT = `(function () {
  let theme;
  try {
    theme = localStorage.getItem('theme');
  } catch {
    // Storage blocked (e.g. private mode): fall back to the system preference.
  }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();`;

/** Closes the mobile menu before first paint, so phones don't flash the no-JS layout. */
export const MENU_INIT = `document.querySelector('.header').dataset.menu = 'closed';`;

/** Flags JS support and plays each section's reveal as it scrolls into view. */
export const SECTION_REVEAL = `(function () {
  document.documentElement.classList.add('js-enabled');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const sections = document.querySelectorAll('.section-reveal:not(.section-reveal--instant)');
  if (!sections.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('section-reveal--play');
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
  );

  sections.forEach((el) => {
    observer.observe(el);
  });
})();`;

export const INLINE_SCRIPTS = [THEME_INIT, MENU_INIT, SECTION_REVEAL];
