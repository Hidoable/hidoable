# AGENTS.md

Guidance for AI coding agents (and humans) working in this repo. Follow it unless the owner says otherwise in the conversation.

## Project at a glance

- **Doable** (hidoable.com): single-page freelance studio site. Repo: `TheSoulPad/hidoable`.
- **Stack:** Astro (static output), no UI framework, plain CSS. Node version is pinned in `.nvmrc` (use `fnm use` / `nvm use`).
- **Where things live:** copy in `src/consts.ts`; design tokens (colors, spacing) as CSS variables at the top of `src/styles/global.css`; layout in `src/layouts/Base.astro`.
- **Work is tracked in GitHub issues** with labels: `setup`, `design`, `content`, `feature`, `seo`, `performance`, `accessibility`, `deploy`.

## Golden rules

1. **Never commit or push directly to `main`.** All changes go through a branch and a pull request.
2. **Never force-push** to `main`, and never rewrite history that has been pushed and shared, unless the owner explicitly asks.
3. **Ask before anything outward-facing:** pushing a branch, opening, merging or closing a PR, creating, editing or closing issues, creating labels or releases, changing repo settings.
4. **Never bypass checks:** no `--no-verify`, no skipping hooks, no disabling CI to get green.
5. **Never commit secrets** (`.env`, API tokens, credentials). If one is committed by accident, stop and tell the owner; rotating the secret matters more than removing it from history.
6. **Don't revert or overwrite changes you didn't make.** If the working tree has unexpected edits, ask before touching them.
7. **Every new branch and every PR starts from the latest `main`.** Never branch from, or open a PR against, another feature branch unless the owner specifically asks for it.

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

## Before opening a pull request

Run these and make sure they pass with no new warnings:

```bash
npm ci
npm run build
```

For visual changes, check the page in a browser in **both light and dark themes** and at phone width. For color changes, confirm text contrast meets WCAG AA (4.5:1 for body text).

## Pull requests

- **The base branch is always `main`** (`gh pr create --base main`), unless the owner specifically asks for something else. Never target another feature branch.
- If `main` has moved on since you branched, pull it and rebase onto (or merge) the latest `main` before requesting review. Resolve conflicts on your branch, never on `main`.
- Title: same style as a commit subject.
- Description:
  - What changed and why (1–3 sentences).
  - Linked issue (`Closes #N` / `Refs #N`).
  - How it was tested (commands run, browsers/themes checked).
  - Screenshots for visual changes (light and dark).
  - Anything left for a follow-up.
- Keep PRs reviewable: one concern per PR; split large changes.
- Prefer **squash merge** so `main` gets one clean commit per PR. Merging is the owner's call.
- Once merged: `git switch main && git pull --ff-only`, then delete the local branch (`git branch -d <branch>`).

## Issues

- Check for an existing issue before creating one, so there are no duplicates.
- Use the labels above; a title that states the outcome ("Contact form: connect Web3Forms and test delivery").
- Tick task checkboxes in the issue as work lands, and note anything deferred.
- Close issues through the PR that completes them (`Closes #N`), not by hand.

## Dependencies

- Add or upgrade dependencies on their own branch (e.g. `chore/upgrade-astro`), with a note on why.
- Don't run `npm audit fix --force` without reviewing what it changes: it can do major-version upgrades.
- After any dependency change: `npm ci && npm run build` must pass on the `.nvmrc` Node version.
