# Repository agent instructions

These instructions apply throughout the repository. Follow more specific guidance in nested `AGENTS.md` files: `apps/storefront/AGENTS.md`, `apps/storefront/app/AGENTS.md`, and `apps/backend/AGENTS.md`. Every `CLAUDE.md` is a symlink to the `AGENTS.md` beside it; edit `AGENTS.md` only.

## Repository layout

This is a pnpm workspace monorepo for an ecommerce shop:

- `apps/storefront/` (`@ecommerce/storefront`): Nuxt 4 storefront using Vue, TypeScript, Pinia, Tailwind CSS, and Nuxt server routes that proxy the Medusa store API.
- `apps/backend/` (`@ecommerce/backend`): Medusa v2 commerce server (custom modules, workflows, API routes, admin extensions). It runs in Docker for local development and production.
- Root: workspace configuration (`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`), changesets, CI and deploy workflows (`.github/`), the Hetzner production stack (`deploy/hetzner/`: Compose, Caddy, deploy and backup scripts), and agent configuration (`.agents/`, `.claude/`).

## Working in this repository

- Use Node.js `>=26.0.0 <27` (`.nvmrc`, `mise.toml`) and the pnpm version pinned in the root `package.json`. Install once from the root with `pnpm install`; there is one lockfile. Do not add per-app lockfiles, `.npmrc`, or `packageManager` fields; workspace settings live in `pnpm-workspace.yaml`.
- Run app scripts from the root with `pnpm --filter @ecommerce/storefront <script>` or `pnpm --filter @ecommerce/backend <script>`, or use the root shortcuts (`pnpm dev`, `pnpm dev:backend`, `pnpm backend:down`).
- The backend is started with Docker (`pnpm dev:backend` runs `docker compose up --build -d` in `apps/backend`). Run Medusa CLI commands such as migrations inside the container; see `apps/backend/AGENTS.md`.
- Inspect relevant code and nearby conventions before editing. Keep changes focused, preserve existing user changes, and review the final diff. Changes that span both apps (for example a new store API route and its storefront consumer) must keep the contract consistent on both sides.
- Load the applicable project skills below for detailed guidance. If your agent cannot load skills, read their `SKILL.md` files directly.
- Do not edit generated outputs such as `.nuxt/`, `.output/`, `.medusa/`, `dist/`, or `node_modules/`.

## Environment files and secrets

- Each app keeps its own env files next to its code: `apps/storefront/.env` (+ `.env.sentry-build-plugin`) and `apps/backend/.env` (+ `.env.production` on servers).
- Real env files are git-ignored, excluded from Docker build contexts by each `Dockerfile.dockerignore`, and denied to Claude in `.claude/settings.json`. Never read, print, copy, or commit them, and never bake them into images; Docker Compose supplies them at runtime through `env_file`.
- Document new variables with placeholder values in the app's `.env.example`. Keep secrets out of client code and Nuxt `runtimeConfig.public`.

## Project skills

All paths are under `.agents/skills/` (exposed to Claude through the `.claude/skills` symlink); load the relevant skill when working on its topic.

Repository-wide:

- `project-info`: project purpose, stack, and integrations for both apps.
- `project-setup`: prerequisites, installation, environment, Docker, and local development.
- `project-commands`: root and per-app scripts and command usage.
- `project-architecture`: monorepo layout and application boundaries.
- `project-testing`: test organization, test design, and focused runs.
- `project-conventions`: implementation, frontend, backend, and ecommerce conventions.
- `project-code-comments`: writing and maintaining useful comments.
- `project-security`: security, secrets, input handling, and configuration boundaries.
- `draft-pr`: branch, changeset, commit, push, and open a draft pull request with a short what/why/how/testing description.

Storefront: `vue`, `vue-best-practices`, `vue-router-best-practices`, `vue-testing-best-practices`, `vueuse-functions`, `pinia`, `vitest`, `web-design-guidelines`.

Backend: `building-with-medusa`, `db-generate`, `db-migrate`, `building-admin-dashboard-customizations`, `learning-medusa`, `new-user`. Medusa's `building-storefronts` and `storefront-best-practices` describe generic Medusa storefront patterns; prefer the existing storefront code and project skills when they differ.

## Required validation

After every change, including documentation and agent instructions, run the following from the repository root before finishing. Run focused checks first when useful (for example `pnpm --filter @ecommerce/storefront run lint`).

```bash
pnpm run lint
pnpm run type-check
pnpm run test
pnpm knip
```

`pnpm run test` runs the storefront Vitest projects once and the backend unit tests. Backend integration tests need a database: CI runs them, locally they are run on request only. `pnpm knip` finds unused files, exports and dependencies; CI fails on any finding, so remove it or, when it is kept on purpose, add an ignore entry to `knip.jsonc` with a comment saying why.

Also run `pnpm run build` for build configuration, dependency, or deployment changes, and build the affected image for Docker changes (`docker compose -f apps/backend/docker-compose.yml build`, `docker compose -f apps/storefront/docker-compose.prod.yml build`). For user-facing changes, verify relevant responsive and accessible behavior where feasible: with the dev servers running, `pnpm check:pages` opens the affected pages in a headless browser, reports console and request errors, and saves screenshots to look at (see `project-testing`). Report its result rather than an unverified "manual check". For changes to the catalog, search, cart, checkout or sign-in flows, also run `pnpm test:e2e` (same servers; see `project-testing`).

Fix failures caused by your changes and rerun affected checks. Do not change unrelated code to resolve pre-existing failures. In the final response, report the commands run and whether each passed, failed, or could not run, including relevant blockers or pre-existing failures.
