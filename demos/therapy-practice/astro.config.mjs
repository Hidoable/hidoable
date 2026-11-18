// @ts-check
import { defineConfig } from 'astro/config';
import netlify from '@astrojs/netlify';
import tina from '@tinacms/astro/integration';
import { tinaAdminDevRedirect } from '@tinacms/astro/vite';

// Pages are prerendered to static HTML. The only on-demand route is
// /tina-island/*, which the visual editor calls to refresh the preview,
// so we need an adapter. The demo is hosted on Netlify (netlify.toml);
// the adapter turns that one route into a Netlify Function.
export default defineConfig({
  output: 'static',
  adapter: netlify(),
  integrations: [tina()],
  vite: {
    plugins: [tinaAdminDevRedirect()],
    ssr: { noExternal: ['@tinacms/astro', '@tinacms/bridge'] },
  },
});
