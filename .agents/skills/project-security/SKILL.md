---
name: project-security
description: Covers secrets, untrusted input, runtime configuration, and ecommerce data boundaries. Use when changing APIs, authentication, integrations, configuration, or data handling.
---

# Project security

- Validate and sanitize untrusted input at appropriate boundaries. Preserve authentication, authorization, and API contracts unless the task requires a change.
- Keep secrets in server-only configuration and out of client code, logs, tests, and commits. Nuxt `runtimeConfig.public` is exposed to clients; use server-only configuration for private credentials.
- Never expose internal errors or sensitive customer, payment, or session data to users. Return useful, appropriately scoped error messages.
- Follow existing Medusa proxy, cart, and integration patterns after inspecting their implementations; do not assume client-supplied prices or permissions are authoritative.
- Keep `.gitignore` aligned with generated outputs and local-only artifacts. Do not commit `.env` files or real credentials.

## Existing boundaries to preserve

- `server/utils/medusa-proxy.ts` adds the publishable key and Medusa locale and forwards the incoming cookie by default. `forwardSetCookies` preserves upstream session cookies. Review the destination and request scope before changing forwarding behavior; never log cookie or authorization values.
- `server/utils/cart.ts` provides `assertCartOwnership`, comparing the requested cart ID with the session's `cart_id` or legacy `cartId` cookie. When changing cart endpoints, inspect existing ownership checks and test unauthorized access before any upstream mutation.
- `server/utils/region.ts` provides `getRequiredRegionId` and `getOptionalRegionId`: malformed IDs and repeated query values must not silently become upstream requests. Use the appropriate helper and test rejected inputs.
- `server/utils/turnstile.ts` verifies tokens against Cloudflare with a server-side secret and checks allowed actions. For protected forms, inspect the existing caller and maintain server-side verification rather than relying on client-side widget completion.
- `assertMedusaResponse` maps upstream server failures to 502 with a caller-provided public message; network and timeout failures map to 503 in `toUpstreamError`. Preserve safe public errors and avoid exposing stored upstream details.
- Analytics and error reporting can transmit data externally. Inspect the existing consent and integration code before adding events, and exclude credentials, payment data, and unnecessary personal data.
