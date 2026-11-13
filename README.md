# Doable

Minimal, fast business site built with [Astro](https://astro.build). Static output, no client JS
except the theme toggle and the contact form.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs to dist/
npm run preview
```

## Lint and test

```bash
npm run lint           # ESLint
npm run check          # astro check (types)
npm run test:install   # once: download Chromium for Playwright
npm test               # end-to-end tests against a production build
```

CI runs lint, type-check and the tests on every pull request.

## Customize

- **Content:** everything (name, email, services, projects, process) lives in `src/consts.ts`.
- **Colors / type / spacing:** CSS variables at the top of `src/styles/global.css`.
  Palette is neutral; change `--accent` (and its dark variant) to add a brand colour.
- **Dark / light:** toggle in the header. Defaults to the visitor's system setting and
  remembers their choice. Theme is applied by an inline script in `src/layouts/Base.astro`
  before first paint, so there is no flash.
- **Contact form:** uses [Web3Forms](https://web3forms.com) (free, no backend). Paste your
  access key into `PUBLIC_WEB3FORMS_KEY` in a local `.env` file (copy
  `.env.example`; never commit `.env`). In production, set it in the Netlify
  site settings under Environment variables.
- **Domain:** set `site` in `astro.config.mjs` before deploying.

## Deploy

Cloudflare Pages or Netlify: connect the repo, build command `npm run build`, output `dist`.
