import { defineConfig, envField } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// `site` is used for canonical URLs, Open Graph URLs and the sitemap.
export default defineConfig({
  site: 'https://hidoable.com',
  compressHTML: true,
  // Environment variables, validated at build time. Values come from .env
  // locally (gitignored; see .env.example) and from the Netlify site settings
  // in production. Never hardcode them in the source.
  env: {
    schema: {
      // Web3Forms access key for the contact form. Public by design (it ships
      // in the page), so context "client". Optional so builds without it (CI,
      // forks) still work; the form then falls back to email.
      PUBLIC_WEB3FORMS_KEY: envField.string({ context: 'client', access: 'public', optional: true }),
    },
  },
  integrations: [
    // Generates /sitemap-index.xml (+ /sitemap-0.xml) at build time.
    // The 404 page is left out: it isn't a page we want indexed.
    sitemap({ filter: (page) => !page.includes('/404') }),
  ],
});
