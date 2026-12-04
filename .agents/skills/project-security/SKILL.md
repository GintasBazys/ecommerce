---
name: project-security
description: Covers secrets and env files, untrusted input, runtime configuration, Docker contexts, and ecommerce data boundaries in the storefront and Medusa backend. Use when changing APIs, authentication, integrations, configuration, or data handling.
---

# Project security

- Validate and sanitize untrusted input at appropriate boundaries. Preserve authentication, authorization, and API contracts unless the task requires a change.
- Keep secrets in server-only configuration and out of client code, logs, tests, and commits. Nuxt `runtimeConfig.public` is exposed to clients; use server-only configuration for private credentials.
- Never expose internal errors or sensitive customer, payment, or session data to users. Return useful, appropriately scoped error messages.
- Do not assume client-supplied prices or permissions are authoritative; the backend computes prices, totals, and ownership.

## Env files and secrets

- Real env files (`apps/*/.env`, `.env.production`, `.env.local`, `apps/storefront/.env.sentry-build-plugin`) are ignored by the root `.gitignore` at any depth and denied to Claude in `.claude/settings.json`. Never read, print, or commit them. Add new variables to the app's `.env.example` with placeholder values.
- Docker builds use the repository root as context. Each `apps/<app>/Dockerfile.dockerignore` is an allow-list that keeps env files, `node_modules`, and the other app out of the build context. Images receive configuration only at runtime through Compose `env_file` or the hosting provider. Never `COPY` an env file or pass a secret as a build argument; the Stripe *public* key is the only build argument.
- `render.yaml` marks secrets `sync: false` or `generateValue: true`; keep new secrets out of the blueprint's values.
- Keep `.gitignore` aligned with generated outputs and local-only artifacts.

## Storefront boundaries (`apps/storefront/`)

- `server/utils/medusa-proxy.ts` adds the publishable key and Medusa locale and forwards the incoming cookie by default. `forwardSetCookies` preserves upstream session cookies. Review the destination and request scope before changing forwarding behavior; never log cookie or authorization values.
- `server/utils/cart.ts` provides `assertCartOwnership`, comparing the requested cart ID with the session's `cart_id` or legacy `cartId` cookie. When changing cart endpoints, inspect existing ownership checks and test unauthorized access before any upstream mutation.
- `server/utils/region.ts` provides `getRequiredRegionId` and `getOptionalRegionId`: malformed IDs and repeated query values must not silently become upstream requests. Use the appropriate helper and test rejected inputs.
- `server/utils/turnstile.ts` verifies tokens against Cloudflare with a server-side secret and checks allowed actions. For protected forms, inspect the existing caller and maintain server-side verification rather than relying on client-side widget completion.
- `assertMedusaResponse` maps upstream server failures to 502 with a caller-provided public message; network and timeout failures map to 503 in `toUpstreamError`. Preserve safe public errors and avoid exposing stored upstream details.

## Backend boundaries (`apps/backend/`)

- Register validation and authentication for custom routes in `src/api/middlewares.ts`; store routes are public apart from the publishable key, so scope data by sales channel and authenticated customer where relevant.
- Keep CORS lists (`STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`) explicit, and keep `JWT_SECRET` / `COOKIE_SECRET` strong and environment-provided.
- Sanitize user-supplied rich text (`sanitize-html`) before storing or rendering it, and rate-limit public write endpoints the way the restock module does.
- Analytics, email, and error reporting can transmit data externally. Inspect the existing consent and integration code before adding events, and exclude credentials, payment data, and unnecessary personal data.
