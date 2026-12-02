---
name: project-commands
description: Lists pnpm scripts for development, validation, testing, and builds. Use when running or selecting repository commands.
---

# Project commands

Run commands from the repository root using the versions specified in `package.json`.

| Purpose | Command |
| --- | --- |
| Install dependencies | `pnpm install` |
| Start development server | `pnpm run dev` |
| Lint | `pnpm run lint` |
| Apply ESLint fixes | `pnpm run lint:fix` |
| Type-check | `pnpm run type-check` |
| Run all tests once | `pnpm run test -- --run` |
| Run unit tests once | `pnpm run test:unit -- --run` |
| Run Nuxt tests once | `pnpm run test:nuxt -- --run` |
| Build | `pnpm run build` |
| Preview a production build | `pnpm run preview` |

The test scripts invoke Vitest; `--run` makes them exit after one run rather than entering watch mode. `lint:fix` can modify files, so review its changes. Follow the mandatory validation policy in root `AGENTS.md`; use `project-testing` for focused testing guidance.

## Practical details

- `pnpm run type-check` executes `npx nuxt typecheck`; it checks application and test types and relies on Nuxt's generated configuration.
- To select one test file, use `pnpm exec vitest run test/unit/server/utils/cart.spec.ts`; use `pnpm exec vitest run --project nuxt test/nuxt/components/Shared/BaseModal.spec.ts` for a Nuxt component example.
- `pnpm run build` runs `nuxt build`; `pnpm run preview` requires a production build. `pnpm run generate` invokes `nuxt generate` and is a separate static-generation operation.
- Do not assume a check succeeded because another did: lint, type-check, and Vitest exercise different things. Record the actual result of each required check, including environment or dependency failures.
