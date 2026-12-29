# Backend agent instructions

These instructions apply within `apps/backend/` and add to the repository root `AGENTS.md`.

- This is the `@ecommerce/backend` package: a Medusa v2 (`@medusajs/*` 2.25.x, pinned exactly) commerce server with PostgreSQL and Redis. Paths below are relative to `apps/backend/`.
- Load `building-with-medusa` before changing modules, workflows, API routes, links, subscribers, or jobs; `db-generate` / `db-migrate` for data model changes; `building-admin-dashboard-customizations` for `src/admin/`.

## Layout

- `medusa-config.ts`: modules, providers, CORS, auth, and file storage, all from environment variables.
- `src/modules/`: custom modules (blog, product-review, wishlist, restock, invoice-generator, resend, and others) with models, services, and migrations.
- `src/workflows/` (and `steps/`): business logic. API routes and subscribers call workflows rather than mutating modules directly.
- `src/api/`: `store/` and `admin/` routes plus `middlewares.ts` (validation and auth). Store routes are consumed by the storefront's Nuxt server routes.
- `src/migration-scripts/`: data changes that `medusa db:migrate` runs once per database, after the migrations. Never rename one that has run.
- `src/links/`, `src/subscribers/`, `src/jobs/`, `src/scripts/`, `src/admin/`: module links, event handlers, scheduled jobs, `medusa exec` scripts, and admin UI extensions.
- `docs/`: feature and deployment notes (Hetzner).
- Do not edit generated `.medusa/`, `public/`, `static/`, `uploads/`, or `node_modules/`.

## Running with Docker

The backend is developed and deployed in Docker. Build context is the repository root, so the image sees the workspace lockfile.

- Start: `pnpm dev:backend` from the root (or `docker compose up --build -d` here). It starts Postgres, Redis and `medusa develop` with this folder live-mounted, admin at `http://localhost:9000/app`.
- Stop: `pnpm backend:down`. Logs: `pnpm backend:logs`.
- Run Medusa CLI commands inside the container, for example `docker compose exec medusa pnpm medusa db:migrate`, `docker compose exec medusa pnpm medusa db:generate <module>`, or `docker compose exec medusa pnpm seed`.
- Production: `docker-compose.prod.yml` (Postgres + Redis + Medusa, env from `.env.production`) and the Hetzner stack in the root `deploy/hetzner/`.
- When the build needs a new file outside `apps/backend/`, update `Dockerfile.dockerignore` (it is an allow-list) and keep env files excluded.

## Environment

- Configuration comes from `apps/backend/.env` (dev, passed by Compose `env_file`) or `.env.production` (prod). Document new variables with placeholders in `.env.example` and in `deploy/hetzner/backend.env.example`.
- Never read or print real env values, and never log secrets, tokens, or customer data.

## Validation

- `pnpm --filter @ecommerce/backend run lint`, `run type-check`, and `run test:unit` run locally without Docker.
- `test:integration:http` and `test:integration:modules` need Postgres and Redis (`pnpm dev:backend`); CI runs them. Locally run them when asked or when the change requires it, and report if no database is available. Settings come from the committed `.env.test` (dummy values only).
- For Dockerfile or dependency changes also run `docker compose build` here.
