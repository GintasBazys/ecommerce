---
name: draft-pr
description: Moves the current changes to a new branch, adds a changeset, commits, pushes, and opens a draft GitHub pull request with a short plain-English description (what, why, how, testing). Use when asked to open, create, or prepare a draft PR or pull request.
---

# Open a draft pull request

Turn the working-tree changes into a draft PR against `master`. Never merge, mark ready for review, or force-push.

## 1. Check the change

- Read `git status` and `git diff master...HEAD` plus the uncommitted diff. Understand what changed and why before writing anything.
- Refuse to stage real env files (`.env`, `.env.production`, `.env.sentry-build-plugin`, and similar), credentials, or generated outputs (`.nuxt/`, `.output/`, `.medusa/`, `dist/`, `node_modules/`).
- Run the required validation from the root `AGENTS.md` (`pnpm run lint`, `pnpm run type-check`, `pnpm run test`, plus `pnpm run build` or Docker builds when that file says so). Fix failures caused by the change. Record each result for the Testing section, including pre-existing or flaky failures.

## 2. Create the branch

- If on `master`, create a branch: `git switch -c <type>/<short-kebab-summary>`, where `<type>` is `feat`, `fix`, `chore`, `docs`, or `refactor` (for example `feat/restock-turnstile`). Uncommitted changes move with it.
- If already on a feature branch, keep it.

## 3. Add a changeset

- Add one when the change affects `@ecommerce/storefront` or `@ecommerce/backend` behavior that belongs in release notes. Skip it for changes that only touch docs, CI, or agent configuration, and say so in the PR.
- Write the file directly instead of running the interactive CLI: `.changeset/<short-kebab-summary>.md`.

  ```md
  ---
  "@ecommerce/backend": minor
  "@ecommerce/storefront": patch
  ---

  One plain sentence describing the change for the changelog.
  ```

- List only the packages that changed. Use `patch` for fixes, `minor` for new features, `major` for breaking changes.
- If the branch already has a changeset for this work, update it rather than adding a second one.

## 4. Commit and push

- Stage files by path, not `git add -A`. Write a short imperative subject line (under 72 characters) and, only if useful, a body of one to three lines. End the message with any attribution lines this session requires.
- Push with `git push -u origin <branch>`.

## 5. Open the draft PR

- Title: short imperative summary, the same as or close to the commit subject.
- Body: follow `.github/pull_request_template.md`. Write it to a temporary file outside the repository, then run:

  ```bash
  gh pr create --draft --base master --title "<title>" --body-file <file>
  ```

- If `gh` is missing or not authenticated (`gh auth status`), do not install it. Push the branch, then give the user the compare URL (`https://github.com/<owner>/<repo>/compare/master...<branch>?expand=1`, owner and repo from `git remote get-url origin`) and the title and body ready to paste. Ask them to tick "Create draft pull request".
- Report the PR URL when done.

## Writing the description

Plain English, short, no filler. Aim for under 200 words. A reviewer should understand the change in under a minute.

- **What:** two to four bullets on the changes that matter most to a reviewer or user. Do not list every file.
- **Why:** one or two sentences on the problem or goal.
- **How:** the key design decisions or tradeoffs only, as one to three bullets. Skip anything obvious from the diff.
- **Testing:** the commands run and whether each passed, plus any manual checks. State what was not run (for example backend integration tests that need a database).
- **Deploy notes:** only when needed: migrations to run, new environment variables (names only, never values), config or order-of-deploy steps. Otherwise write "None".

Avoid marketing language, restating the diff line by line, and hedging. Use the same words the code uses for names.
