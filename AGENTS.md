# Repository agent instructions

These instructions apply throughout the repository. Follow more specific guidance in nested `AGENTS.md` files, including `app/AGENTS.md` for frontend work.

## Working in this repository

- This is a Nuxt 4 ecommerce storefront using Vue, TypeScript, Pinia, Tailwind CSS, and Nuxt server routes. Use pnpm; the project requires Node.js `>=26.0.0 <27` and pins `pnpm@12.25.1`.
- Inspect relevant code and nearby conventions before editing. Keep changes focused, preserve existing user changes, and review the final diff.
- Load the applicable project skills below for detailed guidance. If your agent cannot load skills, read their `SKILL.md` files directly.
- Do not edit generated outputs such as `.nuxt/`, `.output/`, `dist/`, or `node_modules/`. Keep secrets and local environment files out of commits and client code.

## Project skills

All paths are under `.agents/skills/`; load the relevant skill when working on its topic.

- `project-info`: project purpose, stack, and integrations.
- `project-setup`: prerequisites, installation, environment, and local development.
- `project-commands`: package scripts and command usage.
- `project-architecture`: repository layout and application boundaries.
- `project-testing`: test organization, test design, and focused runs.
- `project-conventions`: implementation, frontend, and ecommerce conventions.
- `project-code-comments`: writing and maintaining useful comments.
- `project-security`: security, input handling, and configuration boundaries.

## Required validation

After every change, including documentation and agent instructions, run the following from the repository root before finishing. Run focused checks first when useful.

```bash
pnpm run lint
pnpm run type-check
pnpm run test -- --run
```

Also run `pnpm run build` for build configuration, dependency, or deployment changes. For user-facing changes, verify relevant responsive and accessible behavior where feasible.

Fix failures caused by your changes and rerun affected checks. Do not change unrelated code to resolve pre-existing failures. In the final response, report the commands run and whether each passed, failed, or could not run, including relevant blockers or pre-existing failures.
