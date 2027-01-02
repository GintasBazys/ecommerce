---
name: project-architecture
description: Maps the monorepo layout, storefront source directories, Nuxt server boundaries, Medusa backend structure, configuration, and tests. Use when locating code or planning architectural changes.
---

# Project architecture

## Monorepo

- `apps/storefront/`: Nuxt storefront (`@ecommerce/storefront`). `apps/backend/`: Medusa server (`@ecommerce/backend`).
- Root: `package.json` (workspace scripts), `pnpm-workspace.yaml` (packages, hoisting, build approvals, overrides), one `pnpm-lock.yaml`, `.changeset/`, `.github/workflows/` (`ci.yml` checks, `release.yml` opens the version pull request, `release-tag.yml` tags it on merge and calls `deploy.yml`, which builds images and deploys to Hetzner), `deploy/hetzner/` (production Compose stack, Caddyfile, deploy and backup scripts), `.agents/` (skills; `.claude/skills` links to it), and `openspec/`.
- The apps share no code packages; their contract is the Medusa HTTP store API. The storefront depends on `@medusajs/types` for response types.

## Storefront (paths relative to `apps/storefront/`)

- `app/` contains the Nuxt frontend: pages, components, layouts, composables, stores, plugins, assets, and utilities. Follow `app/AGENTS.md` when working there.
- `server/api/` contains Nuxt API routes; `server/utils/` contains server-side helpers including Medusa proxy and cart logic.
- `shared/` contains code shared across application layers. `public/` contains public assets.
- `test/unit/` and `test/nuxt/` contain Vitest projects; `test/mocks/` and `test/utils/` provide supporting helpers.
- `nuxt.config.ts` configures modules, runtime settings, route rules, and sitemap/robots paths. `vitest.config.ts`, `eslint.config.mjs`, and `tsconfig.json` configure testing, linting, and TypeScript.
- Do not edit generated `.nuxt/`, `.output/`, `dist/`, or `node_modules/` files.

### Important request and state flows

- **Region and cart:** `server/api/regions.ts` fetches and normalizes Medusa regions using `server/utils/region.ts`. `app/stores/region.ts` selects a region/country and stores them in cookies. `app/plugins/init-app.ts` waits for a ready regional context before regional cart initialization. For cart changes also inspect `app/stores/cart.ts`, `server/api/cart/`, and `server/utils/cart.ts`; the latter handles cart ownership, country synchronization, and recovery from poisoned payment sessions.
- **Medusa proxy:** `server/utils/medusa-proxy.ts` constructs upstream URLs and headers, forwards cookies, parses responses, maps errors, and exposes helpers for forwarding `Set-Cookie`. Check callers before changing these shared semantics.
- **Language:** `@nuxtjs/i18n` serves English at `/` and Lithuanian under `/lt` (`prefix_except_default`); the URL alone sets the language, with no browser-language or cookie redirect. Every page's translated path lives in `i18n/pages.ts` (`customRoutes: "config"`), which the sitemap also reads, and its `robots` mark there yields the robots.txt and sitemap exclusions; messages live in `i18n/locales/*.json` (`i18n/i18n.config.ts` adds the Lithuanian plural rule). API routes send message keys (`api.*`), which the browser translates through `useApiErrorMessage()`, so the server never needs the shopper's language for its own copy. Pages render server islands through `<LocaleIsland>`, which renders them at the locale's home URL so they follow the page's language. Product, category and blog handles can differ per locale: Medusa's translation module can't translate them, so the backend's `localized-handle` module stores them, a `/store/*` middleware swaps them into every store response for the request's locale, and `GET /store/localized-handles` resolves a handle in any language. The Nuxt detail routes resolve the URL's handle there and return each language's handle, and `useLocalizedRouteSlug()` redirects to the page language's handle and feeds the language switcher and hreflang links; the sitemap builds each record's `/lt` URL from its Lithuanian handle. Product, category, cart, blog and homepage text comes from Medusa's translation module (blog and homepage fields are marked `.translatable()`): app code calls the API only through `$api` (`app/plugins/api.ts`, built on `useRequestFetch()`) and `useApi()` (`app/composables/shared/useApi.ts`, a `createUseFetch` composable), which add the page's locale (`lt-LT`) as `?locale=` to every `/api` request, and `server/utils/medusa-proxy.ts` forwards it as `x-medusa-locale` when it is one of the storefront's languages (`shared/locales.ts`); carts keep their own `locale`. Custom Medusa store routes that query products pass `{ locale: req.locale }` to `query.graph`, as Medusa's own `/store/products` does, or call `applyTranslations` for their own records. Customer emails (`apps/backend/src/modules/resend/`, words in `src/lib/email-text.ts`) are written in the order's `locale` (also the invoice PDF, `src/modules/invoice-generator/invoice-text.ts`), the customer's `metadata.locale` (set at sign-up), the password reset request's page locale, or a restock request's `locale`, and link to the matching `/lt` pages. Route changes can affect SEO, sitemap, and robots rules.
- **Page-specific behavior:** `app/composables/category/` and `app/composables/product/` contain listing and product page fetching, pricing, and SEO logic. `app/stores/` contains cart, customer, product, region, and wishlist state. Check the component, composable, API handler, and corresponding test when tracing a feature.

## Backend (paths relative to `apps/backend/`)

- `medusa-config.ts` registers modules and providers (local file storage, auth providers, caching, analytics) from environment variables.
- `src/modules/<name>/`: custom modules with data models, services, and migrations (blog, product-review, wishlist, restock, announcement-bar, home-content, product-media, invoice-generator, resend, auth-facebook, file-local).
- `src/workflows/` and `src/workflows/steps/`: business logic with compensation. Routes, subscribers, and jobs invoke workflows.
- `src/api/store/` and `src/api/admin/`: custom HTTP routes; `src/api/middlewares.ts` adds validation and authentication. `src/links/` defines cross-module links.
- `src/subscribers/` (events such as `order.placed`), `src/jobs/` (scheduled jobs such as restock processing and sending failed emails again), `src/scripts/` (`medusa exec`), `src/migration-scripts/` (data changes `medusa db:migrate` runs once), `src/lib/` (shared helpers), and `src/admin/` (admin widgets and routes).
- Tests: unit tests in `src/**/__tests__/*.unit.spec.ts`, module integration tests in `src/modules/*/__tests__/`, and HTTP integration tests in `integration-tests/http/`.
- Do not edit generated `.medusa/` (types and build output), `public/`, `static/`, or `uploads/`.

## Cross-app changes

When a storefront feature needs new backend data, add or extend the store route, workflow, and module in the backend first. Then add the Nuxt `server/api/` handler and frontend consumer, and keep request and response shapes, error codes, and publishable-key or sales-channel assumptions consistent. `apps/backend/docs/` documents feature contracts such as back-in-stock requests.
