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

- `jest.config.js` selects suites by `TEST_TYPE`: `test:unit` runs `src/**/__tests__/**/*.unit.spec.[jt]s` without a database; `test:integration:modules` runs `src/modules/*/__tests__/` and `test:integration:http` runs `integration-tests/http/`, both with `@medusajs/test-utils`. There are no module integration tests yet (`*.unit.spec` files in those folders belong to `test:unit`), so that suite passes empty. The HTTP suite starts the whole server on a new database that it creates and drops itself, so it needs the Postgres and Redis of `pnpm dev:backend` (or any on the ports in `.env.test`). Keep HTTP tests in `integration-tests/http/server.spec.ts`: a second file cannot start another server in the same Jest process.
- All suites read `apps/backend/.env.test`, committed on purpose: dummy settings that win over `.env`, so tests never use real keys. Add new required variables there, never a secret.
- Focused run: `pnpm --filter @ecommerce/backend exec jest <path>` with `TEST_TYPE=unit` and `NODE_OPTIONS=--experimental-vm-modules` set as in the `test:unit` script.
- Put workflow-step and helper logic in unit tests (`src/workflows/__tests__/`, `src/lib/__tests__/`). Use integration tests for module services and store/admin routes. CI runs both integration suites; locally run them when the change touches routes or middlewares and a database is available, and say so when it is not.

## Local page check (Playwright, `apps/storefront/scripts/page-check.ts`)

A quick look at real pages for agents and developers, not an e2e suite: it is not part of `pnpm run test` or CI. Use it for user-facing changes instead of claiming a "manual check".

- Needs the running dev servers (`pnpm dev`, `pnpm dev:backend`) and Chromium, installed once with `pnpm --filter @ecommerce/storefront exec playwright install chromium`.
- `pnpm check:pages` checks a default set of guest pages, plus a category and product it finds, at desktop and mobile widths. Pass paths to check only those: `pnpm check:pages / /contact --viewport mobile`.
- A page fails on console errors, Vue or hydration warnings, uncaught exceptions, failed or 4xx/5xx requests to the storefront or backend, and horizontal scrolling. Failed requests and console errors on other hosts are listed as warnings; their console warnings are ignored. With `--as customer` or `--as admin`, being sent back to the login page fails the page. The exit code is 1 when a page fails and 2 when the check cannot run (bad arguments, servers down, missing credentials, failed sign-in).
- Full-page screenshots go to `apps/storefront/.page-check/` (git-ignored, cleared on each run). Open the ones for the pages you changed and look at them; passing checks do not prove the layout is right.
- `--as customer` and `--as admin` sign in first (the admin paths are relative to `http://localhost:9000/app`). Credentials come from the `PAGE_CHECK_*` variables in `apps/storefront/.env`, which the script loads itself: never read, print or pass them on the command line. If they are missing, ask the developer to add them and to create the accounts. Creating them is the developer's step, because the command takes the password as an argument: from the repository root they run `docker compose -f apps/backend/docker-compose.yml exec medusa pnpm medusa exec ./src/scripts/seed-dev-users.ts <customer|admin> <email> <password>`. If sign-in fails, the script saves `sign-in-failed.png` and prints any alert the page showed.
- Customer sign-in passes Turnstile only when the local storefront uses Cloudflare's test keys. With real keys the widget may show a challenge to the headless browser: report that, and never try to get around it.
- The script refuses non-local hosts. It pre-answers the cookie banner with "declined"; pass `--cookie-banner` to check the banner itself, and `--headed` to watch the browser.

## E2E tests (Playwright Test, `apps/storefront/e2e/`)

Tests of the critical shop flows against the running dev servers: catalog navigation and search, the cart drawer and cart page (also on a phone viewport), guest checkout up to a ready Stripe payment form, account access, and the Lithuanian (`/lt`) paths and language switcher. They are not part of `pnpm run test`, and `playwright.config.ts` refuses non-local hosts. CI (`.github/workflows/ci.yml`) runs all of them on every pull request and before every deploy, against the production builds and a freshly seeded database; a failed run uploads the report, traces and server logs as the `e2e-report` artifact. There the Stripe tests need the `E2E_STRIPE_SECRET_KEY` secret and `E2E_STRIPE_PUBLIC_KEY` variable, and the signed-in test is always skipped. The repository is public, so keep keys out of Playwright's `request` calls: traces record their headers.

- Needs `pnpm dev`, `pnpm dev:backend`, a seeded catalog and Chromium (see the page check). Run `pnpm test:e2e` from the root, or one file: `pnpm test:e2e e2e/cart.spec.ts --project desktop`. Failures keep a trace and screenshot in `apps/storefront/.e2e-results/`; the HTML report is in `.e2e-report/` (both git-ignored); open a trace with `pnpm --filter @ecommerce/storefront exec playwright show-trace <trace.zip>`.
- Shared helpers are in `e2e/fixtures.ts`: every test starts with the cookie banner declined, `findPhysicalProduct` picks a product from the all-products listing (or `E2E_PRODUCT_PATH`), and `addToCart` clicks as soon as the page is interactive, which also covers a first click before the cart has loaded.
- The signed-in test reuses the `PAGE_CHECK_CUSTOMER_*` account and is skipped without it. Sign-in and checkout need the Turnstile test keys.
- The order test places a real guest order: it takes the cart to a ready payment form, confirms the storefront's PaymentIntent through Stripe's test API with `pm_card_visa`, then completes the cart through `/api/cart/complete-cart` with the browser's session and opens the confirmation page. It does not click "Pay now", because Stripe's payment form runs its own invisible bot check that can hold a headless browser; never try to get past that check. The bank-payment tests confirm with EPS the same way, choose the outcome on Stripe's test page for the bank, and come back through `/payment-return`. All of them need `E2E_STRIPE_SECRET_KEY` (the backend's test-mode key) in `apps/storefront/.env`, refuse live keys, and are skipped without one: never read or print the key, and ask the developer to add it.
- Prefer roles and accessible names over CSS selectors, and wait for what the shopper would see (or a saved response) rather than fixed timeouts. In development Nuxt DevTools adds its own dialog, so find dialogs by name.

## High-value regression cases

- For regional changes, cover missing, malformed, duplicate, or unavailable regions, the `idle`/`loading`/`ready`/`error` states, and no cart request before readiness. Existing examples: `test/unit/stores/region.spec.ts` and `test/nuxt/regional-recovery.spec.ts`.
- For cart changes, cover session ownership, country/region changes, failed upstream responses, and the relevant recovery path; see `test/unit/server/utils/cart.spec.ts` and `test/unit/stores/cart.spec.ts`.
- For backend store routes, cover validation failures, publishable-key or sales-channel scoping, duplicate and idempotent requests, and that unauthenticated callers cannot reach customer data.
- For user-facing interaction changes, assert accessible labels, keyboard behavior, and relevant loading/error states rather than only component internals. Use real browser or viewport checks when feasible; happy-dom does not establish visual responsiveness.
