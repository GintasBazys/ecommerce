# Storefront agent instructions

These instructions apply within `apps/storefront/` and add to the repository root `AGENTS.md`. Frontend code under `app/` also follows `app/AGENTS.md`.

- This is the `@ecommerce/storefront` package: a Nuxt 4 storefront using Vue, TypeScript, Pinia, Tailwind CSS, and Nuxt server routes. Paths below are relative to `apps/storefront/`.
- Commerce data comes from the Medusa backend in `apps/backend/` through the Nuxt server routes in `server/api/` and the proxy helpers in `server/utils/`. The browser never talks to Medusa admin APIs. When a change needs new backend data, change the backend store route and the storefront consumer together.
- Run scripts from the repository root with `pnpm --filter @ecommerce/storefront <script>` (for example `dev`, `lint`, `lint:fix`, `type-check`, `test:unit`, `test:nuxt`, `build`), or from this directory with `pnpm run <script>`.
- Runtime configuration comes from `apps/storefront/.env` (see `.env.example`). Only `NUXT_PUBLIC_*` values may reach the client.
- Do not edit generated outputs such as `.nuxt/`, `.output/`, `.data/`, or `node_modules/`.
- The production image is built from the repository root with `Dockerfile` here (`docker compose -f apps/storefront/docker-compose.prod.yml build`). Keep `Dockerfile.dockerignore` in step when adding files the build needs.
- Relevant skills: `project-*` (storefront sections), `vue`, `vue-best-practices`, `vue-router-best-practices`, `vue-testing-best-practices`, `vueuse-functions`, `pinia`, `vitest`, `scss-best-practices`, `web-design-guidelines`, `integration-nuxt-4`.
