# TinaCMS workflow

How we set up and run TinaCMS for client websites and blogs, and for our own
demo. It records the decisions we made and the fixes we needed, so each new
setup is quick and repeatable.

- **Demo:** [`demos/therapy-practice`](../demos/therapy-practice/README.md)
- **Why TinaCMS:** clients edit by clicking the text on their page, with a
  live preview, and log in with email. See the comparison in the demo README.

## How it fits together

| Piece | What it does | Whose account |
| --- | --- | --- |
| **GitHub repo** | Holds the site's code **and** its content (for the demo, `src/content/site/home.json`). Every save is a commit. | Doable's GitHub org |
| **TinaCloud project** | Logs editors in, runs the editor's content API, and commits saves to GitHub through its GitHub app | Doable's TinaCloud account |
| **Netlify site** | Builds the site from the repo and hosts it. Rebuilds on every commit to its production branch. | The client's account (demo: Doable's) |

### What happens when someone presses Save

1. **TinaCloud commits the change.** The form becomes an updated content file,
   committed to the branch through TinaCloud's GitHub app. The editor never
   needs a GitHub account.
2. **The editor updates right away**, from TinaCloud's own index of the content.
3. **Netlify sees the new commit and rebuilds**, which takes about a minute.
4. **The public site updates** once the deploy finishes.

The change is saved at once, but the public page catches up about a minute
later. Every save is in Git history, so any edit can be compared or reverted.

**Decision: direct saves, no review step.** We don't use TinaCloud's editorial
workflow (draft branches and pull requests, Team plan). A review step isn't
client-friendly, and small sites don't need it.

## Branches

| Site | Editor saves to | Netlify production branch |
| --- | --- | --- |
| Client site | The client's `main` (it is their live site) | `main` |
| Our demo | `demo-content`, never `main` | `demo-content` |

The demo uses its own branch so client demos don't add commits to `main`.
`demo-content` only ever follows `main` and is never merged back into it.

## One-time setup

Do these **in this order**. The order matters: TinaCloud only indexes a branch
when it receives a push, so a branch pushed before the project existed shows up
as "not on TinaCloud" (see [Troubleshooting](#troubleshooting)).

1. **The code is ready.** The repo has `tina/config.ts` and
   `tina/tina-lock.json` committed, and the site uses a Netlify adapter (the
   `/tina-island` editor route needs one). Don't run `tinacms init` on a project
   that's already set up: it can overwrite the config.
2. **Create the TinaCloud project** at [app.tina.io](https://app.tina.io),
   under Doable's account, linked to the repo.
   - **Name:** the client's name, matching the repo (e.g.
     `clearwater-counseling`). Ours is `doable-therapy-demo`. The name is only
     a dashboard label, and it can be renamed safely.
   - **Site URLs:** every address `/admin` is opened from: the live URL (e.g.
     `https://clearwatercounseling.com`), the Netlify address, and
     `http://localhost:4330` for local testing. Include `https://`, and leave
     out the trailing slash and `/admin`.
   - **Path To Tina Config** (Configuration, then Advanced Settings): only
     needed when Tina isn't at the repo root. The demo's is
     `demos/therapy-practice`, with no leading or trailing slash.
   - **GitHub access:** TinaCloud's GitHub app must have access to the repo
     (GitHub org **Settings**, then **GitHub Apps**, then **TinaCloud**).
3. **Push the content branch** if it isn't `main`. For the demo:
   `git push origin origin/main:refs/heads/demo-content`. If the branch
   already existed, push a new commit to it (see Troubleshooting).
4. **Check that the branch is indexed** on the project's Configuration page
   (green or "Indexed").
5. **Get the keys** from the TinaCloud project:
   - `PUBLIC_TINA_CLIENT_ID`: on the Overview or Configuration page, and in the
     address bar (`app.tina.io/projects/<id>/…`).
   - `TINA_TOKEN`: the **Tokens** tab. A read-only content token is enough,
     because the build only reads content; saving uses each editor's own login.
     **Check the token's branches:** it must cover the branch the site saves to
     (`demo-content`, `main`, or `*`).
6. **Set up Netlify** on the site: production branch (client: `main`, demo:
   `demo-content`), then add both keys under **Site configuration**, then
   **Environment variables**. Mark the token as secret. Then trigger a deploy:
   changed variables only apply to new builds.
7. **Test it:** log in at `https://<site>/admin`, click a heading, edit, save,
   and see the change on the public site after the rebuild.

The demo's production build runs `npm run build:cloud` (`tinacms build -c
"astro build"`). Deploy previews and branch deploys run the local build
(`tinacms build --local --skip-cloud-checks`), because TinaCloud only indexes
the production branch. Their pages render, but their editor doesn't connect.

## Inviting clients and handover

**Decision: Doable owns each TinaCloud project; clients are collaborators.**

- **Inviting a client:** invite them by email from the TinaCloud project, with
  the **editing role, not admin**. They click the link and set up a login,
  about as hard as accepting a shared Google Doc. They can edit and save, but
  can't change settings, tokens or users, so they can't break the setup.
- **Clients only need a TinaCloud login.** No GitHub, Netlify or other
  technical account.
- **Seats:** the free plan allows **2 users per project**, and that includes
  us. The client plus one of us fits. More than 2 needs the Team plan (about
  $24/month per project), which the client pays directly, per the contract.
  One of us can be added temporarily for setup or care-plan edits and removed
  afterwards.
- **Handover on request** (contract section 6): move everything together. The
  repo goes to the client's GitHub, the TinaCloud project is transferred or
  recreated under their account, and the keys are updated in their Netlify
  site. Confirm TinaCloud's current transfer steps the first time we do one.

## Day-to-day editing

- **Log in** at `https://<site>/admin` with the TinaCloud email.
- **Edit** by clicking the text on the page (it opens that field) or by using
  the sections in the sidebar. The preview updates as you type.
- **Save** commits the change. The public site updates about a minute later.
- **Undo a save** by reverting its commit on GitHub (we do this, not the
  client).
- **See edits locally:** `git fetch`, then look at the branch (e.g.
  `origin/demo-content`). Your local copy doesn't update by itself.

## Demo: keeping `demo-content` in step

After a demo PR merges, or after a client demo, reset `demo-content` to `main`.
This also throws away demo edits, which is what we want:

```bash
git fetch origin
git push --force-with-lease origin origin/main:refs/heads/demo-content
```

This is the one force-push in our workflow, and it's only ever on
`demo-content`, a throwaway content branch. Never force-push `main`. To reset
only the text and keep other commits, restore `src/content/site/home.json` from
`main` on `demo-content` and push.

## Troubleshooting

### Build fails: `Branch '<name>' is not on TinaCloud`

The Netlify log shows `ERR_CLOUD_CHECK_FAILED`. The build asks TinaCloud for
the branch's status five times, then gives up.

**1. Check the branch's status from a terminal.** Put in your own values. Run
it in your own terminal, and never paste the token anywhere.

PowerShell (in PowerShell, plain `curl` is a different command and fails with
a `SessionVariable` error):

```powershell
Invoke-RestMethod -Uri "https://content.tinajs.io/db/<CLIENT_ID>/status/<branch>" -Headers @{ "X-API-KEY" = "<TINA_TOKEN>" }
```

Git Bash, macOS or Linux (or `curl.exe` in PowerShell):

```bash
curl -s -H "X-API-KEY: <TINA_TOKEN>" https://content.tinajs.io/db/<CLIENT_ID>/status/<branch>
```

**2. Read the result:**

| Result | Meaning | Fix |
| --- | --- | --- |
| `"status": "unknown"` | The token can see the branch, but TinaCloud hasn't indexed it | Push a new commit to the branch (below) |
| `not authorized to access branch` | The token's branches don't cover this branch | Make a token that covers it, and update `TINA_TOKEN` in Netlify |
| Any other status (e.g. `complete`) | Indexed | The next deploy should pass this check |

If every branch is `unknown`, check the client ID matches the project's address
bar, the project is linked to the right repo, and **Path To Tina Config** is
correct (a wrong path shows an indexing error on the Configuration page).

**3. Trigger indexing with an empty commit.** This is what fixed our demo: the
branch had been pushed before the TinaCloud project existed.

```bash
git fetch origin
git switch -c demo-content-kick origin/demo-content
git commit --allow-empty -m "Trigger TinaCloud indexing"
git push origin HEAD:demo-content
```

Run it in a separate clone or worktree. If the branch still isn't indexed, check
that TinaCloud's GitHub app has access to the repo.

### The page shows "[object Object]"

A rich-text field in a JSON content file was written as a hand-made syntax
tree. In JSON files, Tina expects rich text as a **markdown string**, for
example `"body": "First paragraph.\n\nSecond paragraph."`.

### The editor opens but the preview doesn't update

Check that the site was built with a Netlify adapter and that the
`/tina-island` route was deployed. Also check that the page's address is in the
project's **Site URLs**.

## Secrets

- Never commit `PUBLIC_TINA_CLIENT_ID` or `TINA_TOKEN`. They live only in
  Netlify's environment variables (and a local `.env`, which `.gitignore`
  ignores).
- The client ID isn't secret (it ends up in the editor's code), but keep it with
  the token.
- **Rotating a token:** create a new read-only token covering the same branches,
  update `TINA_TOKEN` in Netlify, trigger a deploy, then delete the old token.
  Rotate it if it's ever exposed, and at handover.
