---
name: project-commands
description: Lists root and per-app pnpm scripts for development, Docker, validation, testing, and builds. Use when running or selecting repository commands.
---

# Project commands

Run commands from the repository root using the versions pinned in the root `package.json`. Target one app with `pnpm --filter @ecommerce/storefront …` or `pnpm --filter @ecommerce/backend …`.

## Root scripts

| Purpose | Command |
| --- | --- |
| Install all dependencies | `pnpm install` |
| Start storefront dev server | `pnpm run dev` |
| Start backend (Docker) | `pnpm run dev:backend` |
| Stop backend / follow logs | `pnpm run backend:down` / `pnpm run backend:logs` |
| Lint both apps | `pnpm run lint` |
| Type-check both apps | `pnpm run type-check` |
| Unused files, exports and dependencies in both apps (Knip, `knip.jsonc`; a finding kept on purpose gets an ignore entry with a comment saying why) | `pnpm knip` |
| Run all tests once | `pnpm run test` |
| Local page check with screenshots (dev servers running; options in `pnpm check:pages --help`) | `pnpm check:pages [paths…]` |
| Storefront e2e tests (dev servers running; Playwright options pass through) | `pnpm test:e2e [files…]` |
| Build both apps | `pnpm run build` |
| Version packages (changesets) | `pnpm run version-packages` |

## Storefront (`pnpm --filter @ecommerce/storefront <script>`)

| Purpose | Script |
| --- | --- |
| Lint / apply fixes | `lint` / `lint:fix` |
| Type-check | `type-check` (`nuxt typecheck`, then `tsc -p scripts`) |
| Unit / Nuxt tests once | `test:unit --run` / `test:nuxt --run` |
| Build / preview | `build` / `preview` |

## Backend (`pnpm --filter @ecommerce/backend <script>`)

| Purpose | Script |
| --- | --- |
| Lint | `lint` (`medusa lint`) |
| Type-check | `type-check` (`tsc` with `tsconfig.type-check.json` and `src/admin/tsconfig.json`) |
| Unit tests | `test:unit` |
| Integration tests (need Postgres and Redis; CI runs them) | `test:integration:http`, `test:integration:modules` |
| Build | `build` (`medusa build`) |
| Docker dev / prod | `docker:up`, `docker:down`, `docker:prod:up`, `docker:prod:down` |
| Email template preview (http://localhost:3001) | `dev:email` |

Medusa CLI commands that touch the database run inside the dev container, for example `docker compose -f apps/backend/docker-compose.yml exec medusa pnpm medusa db:migrate` or `… exec medusa pnpm seed`.

## Practical details

- To run one storefront test file: `pnpm --filter @ecommerce/storefront exec vitest run test/unit/server/utils/cart.spec.ts`, or `… exec vitest run --project nuxt test/nuxt/components/Shared/BaseModal.spec.ts` for a Nuxt component.
- `lint:fix` can modify files, so review its changes. `preview` requires a production build. `generate` runs `nuxt generate`, a separate static-generation operation.
- Do not assume a check succeeded because another did: lint, type-check, and tests exercise different things. Record the actual result of each required check, including environment or dependency failures. Follow the mandatory validation policy in root `AGENTS.md`; use `project-testing` for focused testing guidance.
