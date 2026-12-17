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
- Keep `.gitignore` aligned with generated outputs and local-only artifacts.

## Storefront boundaries (`apps/storefront/`)

- `server/utils/medusa-proxy.ts` adds the publishable key and forwards the incoming cookie by default. `forwardSetCookies` preserves upstream session cookies. Review the destination and request scope before changing forwarding behavior; never log cookie or authorization values.
- `server/utils/cart.ts` provides `assertCartOwnership`, comparing the requested cart ID with the session's `cart_id` or legacy `cartId` cookie. When changing cart endpoints, inspect existing ownership checks and test unauthorized access before any upstream mutation.
- `server/utils/region.ts` provides `getRequiredRegionId` and `getOptionalRegionId`: malformed IDs and repeated query values must not silently become upstream requests. Use the appropriate helper and test rejected inputs.
- `server/utils/turnstile.ts` verifies tokens against Cloudflare with a server-side secret (10 s timeout, fails closed) and checks the form's action and the issuing hostname (`NUXT_TURNSTILE_HOSTNAMES`, else the site URL's host); test-key tokens are refused in production. Forms show the visible widget through `<TurnstileChallenge action="...">`. For protected forms, inspect the existing caller and maintain server-side verification rather than relying on client-side widget completion.
- `server/plugins/csp.ts` sends a nonce-based Content-Security-Policy (`server/utils/csp.ts`) with every server-rendered page whose rendered head carries the nonce, and `app/plugins/csp-nonce.server.ts` puts the nonce on the scripts and script preloads unhead renders, never on page content. `'strict-dynamic'` means scripts loaded by Nuxt's own scripts (Stripe.js, Turnstile, Google Analytics, Sentry) need no host entry, but a new iframe, `fetch`/beacon or WebSocket host goes in `THIRD_PARTY_SOURCES`. It is report-only until `NUXT_CSP_REPORT_ONLY=false`; Trusted Types (`require-trusted-types-for 'script'`) stays report-only and is sent only when there is a report endpoint. Cloudflare inserts some scripts at the edge: it copies the nonce onto its JavaScript detections script only, so turn off Email Address Obfuscation and Rocket Loader before enforcing (`deploy/hetzner/README.md`). Pages must not be cached or rendered without the app, because the nonce changes per request: `modules/csp.ts` fails the build on page route rules with `cache`, `swr`, `isr`, `prerender`, `ssr: false`, a `Cache-Control` without `private` or `no-store`, or a `CDN-Cache-Control`, `Cloudflare-CDN-Cache-Control` or `Surrogate-Control` header; at runtime pages get `Cache-Control: private` and those CDN headers are removed (`isPrivateCacheControl` is the one rule for both). Inline event handlers are blocked, so `Shared/NuxtImage.vue` drops NuxtImg's SSR `onerror`, and ESLint bans `NuxtImg`/`NuxtPicture` everywhere else. Caddy (`deploy/hetzner/Caddyfile`) sends the static headers (HSTS, nosniff, referrer policy, frame options).
- `assertMedusaResponse` turns Medusa refusals it recognises (its `MEDUSA_REFUSALS` table) into marked customer copy; it logs any other failure and sends generic copy, mapping Medusa server errors to 502. Network and timeout failures map to 503 in `toUpstreamError`. Medusa's own text stays in the non-enumerable `upstreamMessage` (read it with `getUpstreamMessage`), for server-side checks only: never send it to the browser.

## Backend boundaries (`apps/backend/`)

- Register validation and authentication for custom routes in `src/api/middlewares.ts`; store routes are public apart from the publishable key, so scope data by sales channel and authenticated customer where relevant.
- Keep CORS lists (`STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS`) explicit, and keep `JWT_SECRET` / `COOKIE_SECRET` strong and environment-provided.
- Medusa routes that must only be reached through the storefront (customer email/password auth, `GET /store/orders/:id`, invoices) use `requireStorefrontProxy` (`apps/backend/src/lib/storefront-proxy.ts`). The storefront sends the shared secret (`NUXT_STOREFRONT_PROXY_SECRET` = backend `STOREFRONT_PROXY_SECRET`) from `server/utils/medusa-proxy.ts`; production refuses these routes when the secret is unset.
- Guests reach their own orders through the encrypted, httpOnly `order_access` session cookie (h3 `useSession`) (`server/utils/order-access.ts`), set when checkout completes or when they confirm the order email on the confirmation page. Never put order verification data (email, postal code) in URLs. Turnstile-protected server routes call `requireTurnstile(event, body.turnstileToken, "<action>")`, and their forms submit through `useTurnstileSubmit`.
- Sanitize user-supplied rich text (`sanitize-html`) before storing or rendering it, and rate-limit public write endpoints the way the restock module does.
- Analytics, email, and error reporting can transmit data externally. Google Analytics loads only after the shopper accepts analytics cookies (`app/plugins/google-analytics.client.ts`); send events through `useAnalytics().track` with payloads built in `app/utils/analytics.ts`, never by calling `gtag` directly. Exclude credentials, payment data, and personal data (emails, names, addresses) from every event.
