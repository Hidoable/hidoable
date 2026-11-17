# Therapy practice demo (TinaCMS)

A one-page landing site for a made-up therapy practice, where the owner edits
the page with **TinaCMS visual editing**: they click the words on the page and
type, and the preview updates as they go. It's a self-contained project with
its own `package.json`, so the hidoable.com build, lint and tests ignore it.

## Run it

```bash
npm --prefix demos/therapy-practice install
npm --prefix demos/therapy-practice run dev
```

- Site: http://localhost:4330
- Editor: http://localhost:4330/admin/index.html

Locally, "Save" writes straight to `src/content/site/home.json`. On a real
client site, TinaCloud saves each edit as a commit to the client's GitHub repo,
and Netlify rebuilds the site.

## How it's built for the client

- **One page, one form.** The whole page is one document
  (`src/content/site/home.json`), split into labelled sections: Practice
  details, Top of the page, About, Services, Fees and insurance, Contact. The
  owner can't create or delete pages by accident.
- **Plain-language labels and hints** in `tina/config.ts`, e.g. what the photo
  description is for.
- **Click to edit.** Every editable element has a `data-tina-field`, so
  clicking it on the page opens its field.
- **Minimal contact form.** Name, email, optional phone and a preferred contact
  method only. There's no free-text box, so visitors aren't invited to send
  health information (HIPAA risk). An editable privacy note and crisis line
  (988) sit with the form. The form isn't connected to anything yet.

## Why TinaCMS (compared Nov 2026, client comfort first)

| | Editing feel | Client login | Cost |
|---|---|---|---|
| **TinaCMS** | Visual: click on the page, live preview | Email via TinaCloud, no GitHub needed | Free for 2 users; Team $24/project/mo |
| Keystatic | Form-based admin, no on-page editing | Keystatic Cloud, no GitHub needed | Free for 3 users; Pro from $10/mo |
| Sveltia CMS | Form-based, modern Decap replacement | Needs a GitHub (or GitLab) account | Free |
| Pages CMS | Simple forms, separate app | Email invite, no GitHub needed | Free |

TinaCMS is the only one where the owner edits on the page itself, which is the
easiest thing to teach in a 30-minute training. It also isn't tied to Astro (it
supports Next.js and others), though Astro is now its default starter. The
trade-offs are a more involved setup (an on-demand `/tina-island` route, so the
site needs an adapter) and a TinaCloud dependency for live editing.

## Going live on a real client site

1. Create a TinaCloud project linked to the client's repo. Set
   `PUBLIC_TINA_CLIENT_ID` and `TINA_TOKEN` in Netlify.
2. Swap `@astrojs/node` for `@astrojs/netlify` in `astro.config.mjs`.
3. Change the build script to `tinacms build -c "astro build"` (no `--local`).
4. Invite the owner by email in TinaCloud.
5. Connect the contact form (e.g. Web3Forms) and add Playwright tests.
