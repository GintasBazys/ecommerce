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

## High-value regression cases

- For regional changes, cover missing, malformed, duplicate, or unavailable regions, the `idle`/`loading`/`ready`/`error` states, and no cart request before readiness. Existing examples: `test/unit/stores/region.spec.ts` and `test/nuxt/regional-recovery.spec.ts`.
- For cart changes, cover session ownership, country/region changes, failed upstream responses, and the relevant recovery path; see `test/unit/server/utils/cart.spec.ts` and `test/unit/stores/cart.spec.ts`.
- For backend store routes, cover validation failures, publishable-key or sales-channel scoping, duplicate and idempotent requests, and that unauthenticated callers cannot reach customer data.
- For user-facing interaction changes, assert accessible labels, keyboard behavior, and relevant loading/error states rather than only component internals. Use real browser or viewport checks when feasible; happy-dom does not establish visual responsiveness.
