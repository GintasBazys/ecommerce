---
name: project-testing
description: Explains this repository's storefront Vitest projects, backend Jest suites, and test practices. Use when changing behavior, fixing bugs, writing tests, or validating changes.
---

# Project testing

- Run a focused test first when useful, then `pnpm run test` from the root (storefront Vitest projects once plus backend unit tests) along with the other checks required by root `AGENTS.md`.
- Add or update meaningful tests for changed behavior and bug fixes when warranted. Prefer observable behavior, realistic edge cases, and existing fixtures and helpers over tests that mirror implementation details.
- Keep tests isolated and avoid real external services or secrets. Use the existing Vitest and Vue testing skills for framework-specific guidance.
- Fix failures introduced by the change and rerun relevant checks. Report exact commands and distinguish pre-existing failures and environment blockers from passing checks.

## Storefront (Vitest, `apps/storefront/`)

- `vitest.config.ts` defines the `unit` project under `test/unit/` with the Node environment and the `nuxt` project under `test/nuxt/` with Nuxt and happy-dom. Shared setup is in `test/setup.ts`.
- Focused run: `pnpm --filter @ecommerce/storefront exec vitest run test/unit/server/utils/cart.spec.ts`.
- For pure helpers, stores, and server guards, start in `test/unit/`. `test/utils/stores.ts` offers `createSetupStore` for setup stores that rely on Nuxt auto-imports; `test/unit/stores/cart.spec.ts` shows mocked region and fetch dependencies.
- For Nuxt components, auto-imports, or rendering behavior, use `test/nuxt/` and `mountSuspended` where appropriate. `test/nuxt/components/Shared/BaseModal.spec.ts` demonstrates teleported DOM, keyboard interactions, and cleanup using `test/utils/dom.ts` and `test/utils/async.ts`.
- For server handlers that use Nuxt/H3 auto-imports, `test/unit/server/api/region-endpoint-guards.spec.ts` demonstrates stubbing globals before dynamically importing a handler, and asserts invalid input never triggers an upstream fetch.
- `test/setup.ts` stubs `ResizeObserver` and cleans up global stubs; `vitest.config.ts` also clears and restores mocks and defines aliases used by both projects. Restore any extra timers, DOM, or state created by a test.

## Backend (Jest, `apps/backend/`)

- `jest.config.js` selects suites by `TEST_TYPE`: `test:unit` runs `src/**/__tests__/**/*.unit.spec.[jt]s` without a database; `test:integration:modules` runs `src/modules/*/__tests__/` and `test:integration:http` runs `integration-tests/http/`, both with `@medusajs/test-utils` and a real Postgres.
- Focused run: `pnpm --filter @ecommerce/backend exec jest <path>` with `TEST_TYPE=unit` and `NODE_OPTIONS=--experimental-vm-modules` set as in the `test:unit` script.
- Put workflow-step and helper logic in unit tests (`src/workflows/__tests__/`, `src/lib/__tests__/`). Use integration tests for module services and store/admin routes. Run integration suites only when a database is available, and say so when it is not.

## Local page check (Playwright, `apps/storefront/scripts/page-check.ts`)

A quick look at real pages for agents and developers, not an e2e suite: it is not part of `pnpm run test` or CI. Use it for user-facing changes instead of claiming a "manual check".

- Needs the running dev servers (`pnpm dev`, `pnpm dev:backend`) and Chromium, installed once with `pnpm --filter @ecommerce/storefront exec playwright install chromium`.
- `pnpm check:pages` checks a default set of guest pages, plus a category and product it finds, at desktop and mobile widths. Pass paths to check only those: `pnpm check:pages / /contact --viewport mobile`.
- A page fails on console errors, Vue or hydration warnings, uncaught exceptions, failed or 4xx/5xx requests to the storefront or backend, and horizontal scrolling. Failed requests and console errors on other hosts are listed as warnings; their console warnings are ignored. With `--as customer` or `--as admin`, being sent back to the login page fails the page. The exit code is 1 when a page fails and 2 when the check cannot run (bad arguments, servers down, missing credentials, failed sign-in).
- Full-page screenshots go to `apps/storefront/.page-check/` (git-ignored, cleared on each run). Open the ones for the pages you changed and look at them; passing checks do not prove the layout is right.
- `--as customer` and `--as admin` sign in first (the admin paths are relative to `http://localhost:9000/app`). Credentials come from the `PAGE_CHECK_*` variables in `apps/storefront/.env`, which the script loads itself: never read, print or pass them on the command line. If they are missing, ask the developer to add them and to create the accounts. Creating them is the developer's step, because the command takes the password as an argument: from the repository root they run `docker compose -f apps/backend/docker-compose.yml exec medusa pnpm medusa exec ./src/scripts/seed-dev-users.ts <customer|admin> <email> <password>`. If sign-in fails, the script saves `sign-in-failed.png` and prints any alert the page showed.
- Customer sign-in passes Turnstile only when the local storefront uses Cloudflare's test keys. With real keys the widget may show a challenge to the headless browser: report that, and never try to get around it.
- The script refuses non-local hosts. It pre-answers the cookie banner with "declined"; pass `--cookie-banner` to check the banner itself, and `--headed` to watch the browser.

## High-value regression cases

- For regional changes, cover missing, malformed, duplicate, or unavailable regions, the `idle`/`loading`/`ready`/`error` states, and no cart request before readiness. Existing examples: `test/unit/stores/region.spec.ts` and `test/nuxt/regional-recovery.spec.ts`.
- For cart changes, cover session ownership, country/region changes, failed upstream responses, and the relevant recovery path; see `test/unit/server/utils/cart.spec.ts` and `test/unit/stores/cart.spec.ts`.
- For backend store routes, cover validation failures, publishable-key or sales-channel scoping, duplicate and idempotent requests, and that unauthenticated callers cannot reach customer data.
- For user-facing interaction changes, assert accessible labels, keyboard behavior, and relevant loading/error states rather than only component internals. Use real browser or viewport checks when feasible; happy-dom does not establish visual responsiveness.
