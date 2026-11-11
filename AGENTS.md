# AGENTS.md

Guidance for AI coding agents (and humans) working in this repo. Follow it unless the owner says otherwise in the conversation.

## Project at a glance

- **Doable** (hidoable.com): single-page freelance studio site. Repo: `TheSoulPad/hidoable`.
- **Stack:** Astro (static output), no UI framework, plain CSS. Node version is pinned in `.nvmrc` (use `fnm use` / `nvm use`).
- **Where things live:** copy in `src/consts.ts`; design tokens (colors, spacing) as CSS variables at the top of `src/styles/global.css`; layout in `src/layouts/Base.astro`.
- **Work is tracked in GitHub issues** with labels: `setup`, `design`, `content`, `feature`, `seo`, `performance`, `accessibility`, `deploy`.

## Golden rules

1. **Never commit or push directly to `main`.** All changes go through a branch and a pull request.
2. **Never force-push** to `main`, and never rewrite shared history, unless the owner explicitly asks. The one routine exception: rebasing your own PR branch onto `main` before merging, pushed with `git push --force-with-lease` (see [Merging](#merging)).
3. **Ask before anything outward-facing:** pushing a branch, opening, merging or closing a PR, creating, editing or closing issues, creating labels or releases, changing repo settings.
4. **Never push a branch with failing lint or tests.** Run `npm run lint`, `npm run check`, and `npm test` locally first; fix failures (or add the tests your change needs) before `git push`. If checks cannot be run in your environment, say so and do not push until the owner confirms.
5. **Never bypass checks:** no `--no-verify`, no skipping hooks, no disabling CI to get green.
6. **Never commit secrets** (`.env`, API tokens, credentials). If one is committed by accident, stop and tell the owner; rotating the secret matters more than removing it from history.
7. **Don't revert or overwrite changes you didn't make.** If the working tree has unexpected edits, ask before touching them.
8. **Every new branch and every PR starts from the latest `main`.** Never branch from, or open a PR against, another feature branch unless the owner specifically asks for it.
9. **Keep `main`'s history clean: rebase, then squash and merge.** Never merge `main` into a branch, and never create a merge commit on `main`. The repo only allows squash merges.

## Branching

`main` is always kept up to date: PRs are merged into it often. So every piece of work starts from a freshly pulled `main`, never from another branch.

**Before creating any branch, every time:**

1. `git status`: check for uncommitted changes. If there are any, deal with them first (commit them on their own branch, or ask the owner).
2. `git switch main`
3. `git pull --ff-only`: get the latest changes, including PRs that were merged since you last pulled.
4. `git switch -c <type>/<short-name>`

```bash
git status
git switch main && git pull --ff-only && git switch -c <type>/<short-name>
```

- **No stacked branches.** Don't create a branch from another feature branch, even if your work builds on it. Wait for that PR to be merged, pull `main`, then branch. The only exception is when the owner explicitly asks for it.
- **After a PR is merged,** switch to `main` and pull before doing anything else, so the next branch includes it.
- Branch names: `<type>/<short-kebab-description>`, using the same types as commits, e.g. `feat/contact-form-web3forms`, `design/warm-palette`, `fix/theme-flash`, `chore/agents-md`, `docs/readme-deploy`.
- One topic per branch. Unrelated work gets its own branch, even if small.
- Delete branches after they are merged.

## Commits

- Small, focused commits that each leave the site building.
- Message format ([Conventional Commits](https://www.conventionalcommits.org) style is welcome but not required):
  - Subject: imperative mood, ≤ 72 characters, no trailing period ("Add sitemap integration", not "Added sitemap.").
  - Blank line, then a body explaining **why** and anything non-obvious, wrapped at ~72 characters.
  - Reference the issue: `Refs #7` for partial work, `Closes #7` only when the PR fully completes it.
- Stage files explicitly; review `git status` and `git diff --staged` before committing. Don't use `git add -A` blindly.
- Commit `package-lock.json` whenever dependencies change. Never commit `node_modules/`, `dist/` or `.astro/`.
- Agents add a `Co-Authored-By:` trailer for attribution when their tooling provides one.

## Before pushing or opening a pull request

Run these and make sure they pass with no new warnings—the same gates apply before **any** `git push` to a remote branch, not only when opening the PR. CI (`.github/workflows/ci.yml`) runs the same lint, type-check and test steps on every PR:

```bash
npm ci
npm run lint     # ESLint (JS/TS + Astro + accessibility rules)
npm run check    # astro check (TypeScript and .astro diagnostics)
npm test         # Playwright: builds, previews and tests the site
```

- First time only: `npm run test:install` downloads the Chromium browser Playwright uses.
- On Windows, `npm ci` fails with `EPERM` while a dev server is running (it can't delete files the server has open). Stop the dev server first, or run the clean install in a separate clone.
- **Every new feature or user-visible behavior change** needs Playwright coverage in the same PR—usually in `tests/site.spec.ts`. Extend existing tests when you can; add new cases when behavior is new. Do not open a feature PR with only manual testing.
- When you touch behavior already under test (hero animation, themes, layout, contact form), keep those tests in sync with the implementation.

For visual changes, check the page in a browser in **both light and dark themes** and at phone width. For color changes, confirm text contrast meets WCAG AA (4.5:1 for body text).

## Pull requests

- **The base branch is always `main`** (`gh pr create --base main`), unless the owner specifically asks for something else. Never target another feature branch.
- If `main` has moved on since you branched, pull it and **rebase** onto the latest `main` (never merge `main` into the branch). Resolve conflicts on your branch, never on `main`.
- Title: same style as a commit subject.
- Description:
  - What changed and why (1–3 sentences).
  - Linked issue (`Closes #N` / `Refs #N`).
  - How it was tested (commands run, browsers/themes checked).
  - Screenshots for visual changes (light and dark).
  - Anything left for a follow-up.
- Keep PRs reviewable: one concern per PR; split large changes.
- In the PR description, list the lint/check/test commands you ran and that they passed.

## Merging

Every PR lands on `main` as **one squashed commit**, with no merge commits. GitHub is configured to allow squash merges only.

- **Only merge a PR the owner has approved**, by number or name (e.g. "merge #15"). Agents may run the merge once it's approved; otherwise it's the owner's click.
- **Only merge when every check has finished and is green.** Check with `gh pr checks <number>`: nothing may be pending or failing. Checks reported as **skipped/skipping count as green** (e.g. Netlify's "Header rules", "Pages changed", "Redirect rules" skip when a PR doesn't touch them). If anything is pending or failing, stop and tell the owner instead of merging.
- **Steps, every time:**
  1. `git status`, then `git switch main && git pull --ff-only`.
  2. `git switch <branch> && git rebase main`. Resolve any conflicts, then `npm run build` must pass.
  3. If the rebase changed anything, `git push --force-with-lease` (only ever on the PR's own branch, never on `main`). This restarts the checks.
  4. Wait until `gh pr checks <number>` shows every check finished and green (pass or skipping).
  5. `gh pr merge <number> --squash --delete-branch`
  6. `git switch main && git pull --ff-only`, then delete the local branch (`git branch -D <branch>`; squashed branches aren't recognized as merged, so `-d` refuses).
- After merging, rebase any other open PR branches onto the new `main` before they are merged.

## Issues

- Check for an existing issue before creating one, so there are no duplicates.
- Use the labels above; a title that states the outcome ("Contact form: connect Web3Forms and test delivery").
- Tick task checkboxes in the issue as work lands, and note anything deferred.
- Close issues through the PR that completes them (`Closes #N`), not by hand.

## Dependencies

- Add or upgrade dependencies on their own branch (e.g. `chore/upgrade-astro`), with a note on why.
- Don't run `npm audit fix --force` without reviewing what it changes: it can do major-version upgrades.
- After any dependency change: `npm ci && npm run build` must pass on the `.nvmrc` Node version.
