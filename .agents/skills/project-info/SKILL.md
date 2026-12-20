---
name: project-info
description: Describes the Medusa Commerce monorepo (Nuxt storefront and Medusa backend), its technology stack, and integrations. Use when planning or implementing changes that need project context.
---

# Project information

- Medusa Commerce is a pnpm workspace monorepo with two apps: `apps/storefront` (`@ecommerce/storefront`) and `apps/backend` (`@ecommerce/backend`). Both require Node.js `>=26.0.0 <27`; the root `package.json` pins the pnpm version.
- **Storefront:** a Nuxt 4 storefront for product discovery, catalog browsing, accounts, cart, checkout, and content pages. It uses Vue 3, TypeScript, Pinia, Tailwind CSS, and Nuxt server routes. Integrations include Stripe (client), Google Analytics 4 (after cookie consent), Sentry, Cloudflare Turnstile, and Mailchimp; Nuxt modules provide image handling, sitemap, and robots support.
- The storefront serves English at `/` and Lithuanian under `/lt` through `@nuxtjs/i18n`. Regional selection (country) affects cart, pricing, and delivery behavior.
- **Backend:** a Medusa v2 server (`@medusajs/*` 2.25.x) with PostgreSQL and Redis, run in Docker. Custom modules cover blog, product reviews, wishlist, restock notifications, announcement bar, home content, product media, invoices (pdfmake), Resend email, and Facebook auth. It also integrates Stripe payments, and Google/Facebook login; uploads use the local file provider on persistent storage (a Hetzner Storage Box mount).
- Storefront commerce operations go through Nuxt `server/api/` handlers that call the backend's Medusa store API (`/store/*`, including custom routes in `apps/backend/src/api/store/`). The admin dashboard is served by the backend at `/app`.
- Product listing and detail, cart, checkout, accounts, and content have distinct pages and shared state; examine the relevant flow end to end, across both apps when a backend route is involved, before changing behavior.
- Consult the root and per-app `README.md`, `package.json`, `apps/storefront/nuxt.config.ts`, and `apps/backend/medusa-config.ts` for current details. Check the actual implementation before assuming an integration or feature works a particular way.
