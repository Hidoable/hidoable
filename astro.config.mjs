import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// `site` is used for canonical URLs, Open Graph URLs and the sitemap.
export default defineConfig({
  site: 'https://hidoable.com',
  compressHTML: true,
  integrations: [
    // Generates /sitemap-index.xml (+ /sitemap-0.xml) at build time.
    // The 404 page is left out: it isn't a page we want indexed.
    sitemap({ filter: (page) => !page.includes('/404') }),
  ],
});
