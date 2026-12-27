---
name: project-setup
description: Sets up the monorepo, the Nuxt storefront, the Dockerized Medusa backend, and local environment files. Use when installing dependencies, configuring runtime settings, or starting development.
---

# Project setup

1. Use Node.js `>=26.0.0 <27` (`.nvmrc`, `mise.toml`) and the pnpm version pinned in the root `package.json`. Docker with Compose is required for the backend.
2. From the repository root, install all workspace dependencies with `pnpm install`. The storefront's postinstall runs `nuxt prepare`. Build-script approvals live in `allowBuilds` in `pnpm-workspace.yaml`.
3. Configure each app from its own `.env.example`: `apps/backend/.env` and `apps/storefront/.env`. Set only the values needed for the work; do not print, commit, or expose local secrets.
4. Start the backend with `pnpm dev:backend` (Docker Compose: Postgres, Redis and `medusa develop` on `http://localhost:9000`, admin at `/app`). A new local database needs `db:migrate`, `pnpm seed` and an admin user (`new-user` skill); the storefront's publishable key must then be the one this database has. Run pending migrations with `docker compose -f apps/backend/docker-compose.yml exec medusa pnpm medusa db:migrate`.
5. Start the storefront with `pnpm dev` and visit `http://localhost:3000` (bound to `127.0.0.1`).

Some integrations need external services and credentials. Report missing prerequisites instead of inventing values.

## Configuration map

- Env files live next to each app and are git-ignored, excluded from Docker build contexts, and denied to Claude in `.claude/settings.json`. Only `.env.example` (and the empty backend `.env.test`) are committed.
- **Backend** (`apps/backend/.env`, passed to the container by `env_file`): `DATABASE_URL` (production; the dev Compose file sets it to its own `postgres` service unless `DEV_DATABASE_URL`/`DEV_DATABASE_SSL` point elsewhere, since a hosted database makes every cart change take seconds), `CACHE_REDIS_URL` (Compose overrides it to the `redis` service), CORS lists, `JWT_SECRET`/`COOKIE_SECRET`, `STOREFRONT_PROXY_SECRET` (shared with the storefront), `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET` (optional in development, required by `deploy.sh`), OAuth and Resend settings. `medusa-config.ts` reads them with `loadEnv` from the app directory.
- **Storefront** (`apps/storefront/.env`): `NUXT_MEDUSA_URL` configures the server-side Medusa URL; `NUXT_PUBLIC_MEDUSA_URL` is public. `NUXT_PUBLIC_PUBLISHABLE_KEY`, `NUXT_PUBLIC_STRIPE_PUBLIC_KEY`, `NUXT_PUBLIC_TURNSTILE_SITE_KEY` and `NUXT_PUBLIC_GOOGLE_ANALYTICS_ID` (empty turns analytics off) are public values, not secrets. `NUXT_TURNSTILE_SECRET_KEY`, `NUXT_STOREFRONT_PROXY_SECRET` (must equal the backend `STOREFRONT_PROXY_SECRET`), `NUXT_ORDER_ACCESS_SECRET` (encrypts the guest order-access cookie) and `NUXT_MAILCHIMP_API_KEY` are private. Runtime values use only these `NUXT_*` names (Nuxt reads them when the server starts; the production image is built without them); `NUXT_SITE_NAME` sets the shop name. `.env.sentry-build-plugin` holds the Sentry upload settings for builds (`SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`).
- The storefront's publishable key must belong to the backend it points at. Create it in the backend admin (Settings → Publishable API Keys) rather than guessing.
- `apps/storefront/eslint.config.mjs` imports generated `.nuxt/eslint.config.mjs`, created by `nuxt prepare`. Do not edit that generated file.

## Docker

- Both Dockerfiles build from the repository root context (`docker build -f apps/<app>/Dockerfile .`), install with `pnpm install --frozen-lockfile --filter <package>...`, and use `apps/<app>/Dockerfile.dockerignore` as an allow-list. Consult them before changing deployment assumptions.
- Backend: `apps/backend/docker-compose.yml` (dev: Postgres with a `postgres_data` volume on `127.0.0.1:5432`, Redis, and Medusa live-mounting the app) and `docker-compose.prod.yml` (Postgres, Redis, Medusa, `.env.production`). Production on Hetzner uses `deploy/hetzner/` (see its README); the backend Dockerfile's default `runner` target is the slim production image, and the dev compose file builds its `build` stage.
- Storefront: `apps/storefront/docker-compose.prod.yml` builds the image, takes its settings from `.env.production` at runtime and serves `.output/server/index.mjs` on port 3000.
