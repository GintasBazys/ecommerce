---
name: project-testing
description: Explains this repository's Vitest projects and test practices. Use when changing behavior, fixing bugs, writing tests, or validating changes.
---

# Project testing

- `vitest.config.ts` defines the `unit` project under `test/unit/` with the Node environment and the `nuxt` project under `test/nuxt/` with Nuxt and happy-dom. Shared setup is in `test/setup.ts`.
- Run a focused test first when useful, for example `pnpm exec vitest run test/unit/server/utils/cart.spec.ts`. Run all projects once with `pnpm run test -- --run` before finishing, along with the other checks required by root `AGENTS.md`.
- Add or update meaningful tests for changed behavior and bug fixes when warranted. Prefer observable behavior, realistic edge cases, and existing fixtures and helpers over tests that mirror implementation details.
- Use existing Vitest and Vue testing skills for framework-specific guidance. Keep tests isolated and avoid real external services or secrets.
- Fix failures introduced by the change and rerun relevant checks. Report exact commands and distinguish pre-existing failures and environment blockers from passing checks.

## Choose the right test layer

- For pure helpers, stores, and server guards, start in `test/unit/`. `test/utils/stores.ts` offers `createSetupStore` for setup stores that rely on Nuxt auto-imports; `test/unit/stores/cart.spec.ts` shows mocked region and fetch dependencies.
- For Nuxt components, auto-imports, or rendering behavior, use `test/nuxt/` and `mountSuspended` where appropriate. `test/nuxt/components/Shared/BaseModal.spec.ts` demonstrates teleported DOM, keyboard interactions, and cleanup using `test/utils/dom.ts` and `test/utils/async.ts`.
- For server handlers that use Nuxt/H3 auto-imports, `test/unit/server/api/region-endpoint-guards.spec.ts` demonstrates stubbing globals before dynamically importing a handler, and asserts invalid input never triggers an upstream fetch.
- `test/setup.ts` stubs `ResizeObserver` and cleans up global stubs; `vitest.config.ts` also clears and restores mocks and defines aliases used by both projects. Restore any extra timers, DOM, or state created by a test.

## High-value regression cases

- For regional changes, cover missing, malformed, duplicate, or unavailable regions, the `idle`/`loading`/`ready`/`error` states, and no cart request before readiness. Existing examples: `test/unit/stores/region.spec.ts` and `test/nuxt/regional-recovery.spec.ts`.
- For cart changes, cover session ownership, country/region changes, failed upstream responses, and the relevant recovery path; see `test/unit/server/utils/cart.spec.ts` and `test/unit/stores/cart.spec.ts`.
- For user-facing interaction changes, assert accessible labels, keyboard behavior, and relevant loading/error states rather than only component internals. Use real browser or viewport checks when feasible; happy-dom does not establish visual responsiveness.
