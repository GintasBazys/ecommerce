---
name: project-setup
description: Sets up the Nuxt storefront and local environment. Use when installing dependencies, configuring runtime settings, or starting development.
---

# Project setup

1. Use Node.js `>=26.0.0 <27` and the `pnpm@12.25.1` version pinned in `package.json`.
2. Install dependencies with `pnpm install`; its postinstall script runs `nuxt prepare`.
3. Consult `.env.example`, `README.md`, and `nuxt.config.ts` for configuration names and defaults. Set only the values needed for the work; do not print, commit, or expose local secrets.
4. Start the development server with `pnpm run dev` and visit `http://localhost:3000`. The configured script binds to `127.0.0.1`.

Some integrations need external services and credentials. Report missing prerequisites instead of inventing values. See `README.md`, `Dockerfile`, and `docker-compose.prod.yml` for deployment setup.

## Configuration map

- `.env.example` contains placeholders and local defaults; copy it to a local `.env` only when needed and do not overwrite existing configuration. The example points Medusa at `http://localhost:9000`; that does not start Medusa.
- `NUXT_MEDUSA_URL` configures the server-side Medusa URL; `NUXT_PUBLIC_MEDUSA_URL` is public. `NUXT_PUBLIC_PUBLISHABLE_KEY`, `NUXT_PUBLIC_STRIPE_PUBLIC_KEY`, and `NUXT_PUBLIC_TURNSTILE_SITE_KEY` are public keys, not secrets.
- `NUXT_TURNSTILE_SECRET_KEY` and `MAILCHIMP_API_KEY` are private. `nuxt.config.ts` also declares the Mailchimp audience ID, public PostHog and Sentry settings, and site URL settings. Check the actual consumer before changing a variable: not every variable in `.env.example` is consumed in the same place.
- `eslint.config.mjs` imports generated `.nuxt/eslint.config.mjs`; after a fresh install, `nuxt prepare` from postinstall creates Nuxt's generated configuration. Do not edit that generated file.
- The Docker build uses Node 26, `pnpm install --frozen-lockfile`, and a Stripe public-key build argument; its production runner serves `.output/server/index.mjs` on port 3000. Consult the Docker files before changing deployment assumptions.
