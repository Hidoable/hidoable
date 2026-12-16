import { defineConfig, envField } from 'astro/config';
import { createHash } from 'node:crypto';
import sitemap from '@astrojs/sitemap';
import { INLINE_SCRIPTS } from './src/lib/inline-scripts.mjs';

/** CSP source for an inline script: its SHA-256, base64. */
const sha256 = (code) => `sha256-${createHash('sha256').update(code).digest('base64')}`;

// `site` is used for canonical URLs, Open Graph URLs and the sitemap.
export default defineConfig({
  site: 'https://hidoable.com',
  compressHTML: true,
  // Inline all CSS into each page's <head>. It's under 10 KB per page, so this
  // costs little and removes the render-blocking stylesheet requests that
  // delay the first paint on mobile. Astro's CSP below hashes these styles.
  build: { inlineStylesheets: 'always' },
  // Environment variables, validated at build time. Values come from .env
  // locally (gitignored; see .env.example) and from the Netlify site settings
  // in production. Never hardcode them in the source.
  env: {
    schema: {
      // Web3Forms access key for the contact form. Public by design (it ships
      // in the page), so context "client". Optional so builds without it (CI,
      // forks) still work; the form then falls back to email.
      PUBLIC_WEB3FORMS_KEY: envField.string({ context: 'client', access: 'public', optional: true }),
      // Cloudflare Web Analytics site token. Public by design (it ships in the
      // page). Optional: without it no analytics script is added, so CI, forks
      // and previews without the variable send nothing.
      PUBLIC_CF_ANALYTICS_TOKEN: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
    },
  },
  // No code blocks on the site; Shiki's inline styles would also break the CSP.
  markdown: { syntaxHighlight: false },
  // Content Security Policy. Astro hashes every script and style it ships and
  // writes the policy into a <meta> tag on each page, so the inline theme
  // script and scoped styles are allowed without 'unsafe-inline'. Headers a
  // <meta> tag can't set (frame-ancestors, HSTS, caching) are in public/_headers.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        // Vite inlines assets under 4 KB, such as the smallest font subset, as data: URIs.
        "font-src 'self' data:",
        // The contact form posts to Web3Forms (fetch, or a plain POST without JS);
        // Cloudflare Web Analytics sends its page-view data to cloudflareinsights.com.
        "connect-src 'self' https://api.web3forms.com https://cloudflareinsights.com",
        // Without JS, Web3Forms redirects to its success page on web3forms.com,
        // and browsers apply form-action to that redirect too.
        "form-action 'self' https://api.web3forms.com https://web3forms.com",
        "base-uri 'self'",
        "object-src 'none'",
      ],
      // Astro hashes the scripts it bundles; is:inline ones are hashed here.
      // Cloudflare's analytics beacon loads from its own host (see Base.astro).
      scriptDirective: {
        resources: ["'self'", 'https://static.cloudflareinsights.com'],
        hashes: INLINE_SCRIPTS.map(sha256),
      },
      styleDirective: {
        // style="--i: 2" attributes set CSS variables for staggered animations.
        resources: [{ resource: "'unsafe-inline'", kind: 'attribute' }],
      },
    },
  },
  integrations: [
    // Generates /sitemap-index.xml (+ /sitemap-0.xml) at build time.
    // The 404 page is left out: it isn't a page we want indexed.
    sitemap({ filter: (page) => !page.includes('/404') }),
  ],
});
