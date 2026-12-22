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

Locally, "Save" writes straight to `src/content/site/home.json`. Online,
TinaCloud saves each edit as a commit to GitHub and Netlify rebuilds the site
(see "Editing the live demo" below).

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

## Editing the live demo (TinaCloud)

The deployed demo has a working editor at `/admin`. Edits made there are saved
to the **`demo-content`** branch, never to `main`, so client demos don't add
commits to `main`.

The full workflow, including accounts, handover and troubleshooting, is
in the [TinaCMS workflow guide](../../docs/tinacms-workflow.md).

| Branch | What it's for | Netlify build |
| --- | --- | --- |
| `main` | Demo code and its starting content | Not deployed for the demo site |
| `demo-content` | The live demo, plus every edit made in the editor | Production, `npm run build:cloud` |
| Pull requests | Changes to the demo code | Deploy previews, `npm run build` (no online editor) |

### One-time setup (owner)

1. Create the branch from `main`: `git push origin origin/main:refs/heads/demo-content`
2. In TinaCloud, create a project for `Hidoable/hidoable`. Under
   Configuration, then Advanced Settings, set **Path To Tina Config** to
   `demos/therapy-practice`. Make sure `demo-content` is indexed.
3. In the demo's Netlify site, set the **production branch** to
   `demo-content`. Add the environment variables `PUBLIC_TINA_CLIENT_ID` and
   `TINA_TOKEN` from the TinaCloud project (never commit them).
4. Trigger a deploy, then log in at `https://<demo site>/admin` with your
   TinaCloud email. Invite the second editor by email in TinaCloud.
5. Check it: click a heading, edit it, save, and see the change on the site
   after Netlify rebuilds (about a minute).

### Bring demo code changes over from `main`

`demo-content` only ever follows `main`; it is never merged into `main`. After a
demo PR merges, reset `demo-content` to `main`. This also throws away any demo
edits, which is what we want:

```bash
git fetch origin
git push --force-with-lease origin origin/main:refs/heads/demo-content
```

### Reset the demo after a client demo

The same command puts the content back to how it is on `main`. To reset only
the text and keep other commits on `demo-content`, restore
`src/content/site/home.json` from `main` on that branch and push.

## Going live on a real client site

The same setup, in the client's own repo:

1. With the client, create a TinaCloud project in the client's own account,
   linked to their repo. Set
   `PUBLIC_TINA_CLIENT_ID` and `TINA_TOKEN` in their Netlify site.
2. Use `@astrojs/netlify` and build with `tinacms build -c "astro build"`. A
   client's edits go to their `main` branch, since that is their live site.
3. Have the client invite one studio owner in TinaCloud.
4. Connect the contact form (e.g. Web3Forms) and add Playwright tests.
