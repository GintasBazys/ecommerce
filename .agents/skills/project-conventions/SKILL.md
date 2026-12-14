---
name: project-conventions
description: Describes storefront and Medusa backend coding, Vue and Nuxt, accessibility, and ecommerce conventions. Use when implementing or reviewing project changes.
---

# Project conventions

- Inspect nearby code and extend established patterns. Keep changes focused, fix root causes, and preserve API contracts, routes, and business logic unless a change or clear defect requires otherwise.
- Keep code readable and appropriately typed; avoid `any`, unnecessary dependencies, and abstractions without a clear benefit. Reuse shared types and helpers where appropriate.
- Prefer Vue Composition API with `<script setup>` and TypeScript, and use Nuxt data fetching, routing, runtime config, and server utilities when they fit. Keep components and composables focused, and clean up listeners and watchers.
- Follow `apps/storefront/app/AGENTS.md` and the existing Vue, Pinia, and related skills for frontend-specific work. Preserve visual consistency, responsive behavior, semantic markup, labeled controls, keyboard access, and relevant SEO metadata.
- Handle missing, malformed, and inconsistent ecommerce data; provide useful loading, empty, and error states where relevant. User-facing text should be professional; do not invent product, customer, or checkout content.
- For comments, see `project-code-comments`; for trust boundaries and secrets, see `project-security`.

## Storefront decisions (paths relative to `apps/storefront/`)

- **Formatting:** `.prettierrc.json` specifies four-space indentation, double quotes, no semicolons, 140-character print width, and no trailing commas. `eslint.config.mjs` defines Vue and import rules. Existing tests may differ: follow the surrounding file and avoid reformatting unrelated code.
- **Language:** The storefront is English-only. Write links as plain paths and keep shared customer-facing error copy in `app/utils/errorMessages.ts` (error page and region notices) or `shared/api-errors.ts` (copy API routes send and the browser shares). Show a failed request to the shopper with `getApiErrorMessage(error, fallback)` from `shared/api-errors.ts`; never show `error.message` or Medusa's own text. In API routes, throw `customerError(status, message)` (`server/utils/errors.ts`) for a refusal the shopper can act on; only that marked copy reaches the page. Throw `serverFailure(status, logMessage)` for a failure the shopper can do nothing about, so the reason is logged and the page shows its own fallback; a malformed request from the storefront's own code throws `genericError(status)`, also unmarked. Do not reintroduce a custom translation or localized-route system; if translations are needed, adopt `@nuxtjs/i18n`.
- **Region and price:** Respect `useRegionStore()` readiness and selected country before region-dependent requests. Reuse existing product price logic in `app/composables/product/useProductPrice.ts`; do not assume one price or currency applies to every region. Show prices and totals with tax included (line prices, cart drawer, cart and checkout summaries agree): use Medusa's `original_item_total`/`item_total` and note the tax as "Incl. … tax" rather than adding a Tax row. Promo codes (`Cart/CartPromoCodes`) and gift cards (`Cart/CartGiftCards`) are self-contained and appear in both the cart and checkout summaries, so shoppers who skip the cart can still use them. Checkout opens on guest checkout.
- **SSR:** `app/plugins/init-app.ts` uses request-aware fetching and forwards relevant request headers for server-side initialization. Guard browser-only APIs with the appropriate client check; avoid sharing request-specific customer or cart state across SSR requests.
- **Styling:** Tailwind CSS v4 through `@tailwindcss/vite` (no PostCSS or SCSS). `app/assets/css/tailwind.css` is the entry: it loads the theme tokens in `tailwind.config.ts` with `@config` and defines shared `ui-*` classes (buttons, fields, eyebrow). Use the semantic colour tokens (`ink-*`, `brand`, `accent-*`, `danger-*`, `success-*`, `warning-*`, `focus`, `surface-soft`) rather than raw `amber`, `rose` or `emerald`, and no hex or arbitrary colour, font-size, radius or shadow values (add a token instead). Use v4 utility names (for example `outline-hidden` rather than `outline-none`). Read [design-system.md](design-system.md) before UI work: it covers tokens and the shared components.
- **UI:** Reuse existing shared controls under `app/components/Shared/` when they fit. For dialogs and drawers, preserve focus, Escape/close behavior, and accessible naming; check the existing component and its tests before extending it.

## Backend decisions (paths relative to `apps/backend/`)

- Follow `apps/backend/AGENTS.md` and load `building-with-medusa` before backend work. Put business logic in workflows and steps with compensation; keep API routes thin (validate, run a workflow, shape the response) and register validators and auth in `src/api/middlewares.ts`.
- Each custom module owns its data models, service, and migrations; relate modules through `src/links/` rather than foreign keys across modules. Generate migrations with `db-generate` instead of writing them by hand, and never edit an applied migration.
- Backend code uses the Medusa ESLint config (`eslint.config.ts`); match the formatting of the surrounding file rather than the storefront Prettier settings.
- Keep `@medusajs/*` packages on one exact version together; upgrade them in a single change and rebuild the Docker image.
