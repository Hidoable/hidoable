// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import tina from '@tinacms/astro/integration';
import { tinaAdminDevRedirect } from '@tinacms/astro/vite';

// Pages are prerendered to static HTML. The only on-demand route is
// /tina-island/*, which the visual editor calls to refresh the preview,
// so we need an adapter. Node is fine for the local demo; a real client
// site would use the adapter for its host (e.g. @astrojs/netlify).
export default defineConfig({
  output: 'static',
  adapter: node({ mode: 'standalone' }),
  integrations: [tina()],
  vite: {
    plugins: [tinaAdminDevRedirect()],
    ssr: { noExternal: ['@tinacms/astro', '@tinacms/bridge'] },
  },
});
