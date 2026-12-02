---
name: project-architecture
description: Maps storefront source directories, Nuxt server boundaries, configuration, and tests. Use when locating code or planning architectural changes.
---

# Project architecture

- `app/` contains the Nuxt frontend: pages, components, layouts, composables, stores, plugins, assets, and utilities. Follow `app/AGENTS.md` when working there.
- `server/api/` contains Nuxt API routes; `server/utils/` contains server-side helpers including Medusa proxy and cart logic.
- `shared/` contains code shared across application layers, including localized route helpers. `content/`, `messages/`, and `public/` contain content, localization messages, and public assets.
- `test/unit/` and `test/nuxt/` contain Vitest projects; `test/mocks/` and `test/utils/` provide supporting helpers.
- `nuxt.config.ts` configures modules, runtime settings, and localized routes. `vitest.config.ts`, `eslint.config.mjs`, and `tsconfig.json` configure testing, linting, and TypeScript.
- Medusa and other integrations cross client/server boundaries; inspect existing routes and helpers before changing contracts. Preserve localization, SEO, and regional behavior where relevant.
- Do not edit generated `.nuxt/`, `.output/`, `dist/`, or `node_modules/` files.

## Important request and state flows

- **Region and cart:** `server/api/regions.ts` fetches and normalizes Medusa regions using `server/utils/region.ts`. `app/stores/region.ts` selects a region/country and stores them in cookies. `app/plugins/init-app.ts` waits for a ready regional context before regional cart initialization. For cart changes also inspect `app/stores/cart.ts`, `server/api/cart/`, and `server/utils/cart.ts`; the latter handles cart ownership, country synchronization, and recovery from poisoned payment sessions.
- **Medusa proxy:** `server/utils/medusa-proxy.ts` constructs upstream URLs and headers, forwards locale and cookies, parses responses, maps errors, and exposes helpers for forwarding `Set-Cookie`. Check callers before changing these shared semantics.
- **Localization:** `shared/route-slugs.ts` defines supported locales and localized route transformations from `messages/en.json` and `messages/lt.json`. `nuxt.config.ts` clones localized routes; `app/composables/useLocalizedPath.ts` provides links for the current locale. Route changes can affect SEO, sitemap, and robots rules.
- **Page-specific behavior:** `app/composables/category/` and `app/composables/product/` contain listing and product page fetching, pricing, and SEO logic. `app/stores/` contains cart, customer, locale, product, region, and wishlist state. Check the component, composable, API handler, and corresponding test when tracing a feature.
