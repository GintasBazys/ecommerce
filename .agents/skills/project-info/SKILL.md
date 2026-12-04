---
name: project-info
description: Describes the Medusa Commerce monorepo (Nuxt storefront and Medusa backend), its technology stack, and integrations. Use when planning or implementing changes that need project context.
---

# Project information

- Medusa Commerce is a pnpm workspace monorepo with two apps: `apps/storefront` (`@ecommerce/storefront`) and `apps/backend` (`@ecommerce/backend`). Both require Node.js `>=26.0.0 <27`; the root `package.json` pins `pnpm@12.25.1`.
- **Storefront:** a Nuxt 4 storefront for product discovery, catalog browsing, accounts, cart, checkout, and content pages. It uses Vue 3, TypeScript, Pinia, Tailwind CSS, and Nuxt server routes. Integrations include Stripe (client), PostHog, Sentry, Cloudflare Turnstile, and Mailchimp; Nuxt modules provide image handling, sitemap, and robots support.
- The storefront supports English (`en`, default) and Lithuanian (`lt`); route slugs are translated as well as UI messages. Regional selection is separate from language selection and affects country, cart, and pricing behavior.
- **Backend:** a Medusa v2 server (`@medusajs/*` 2.23.x) with PostgreSQL and Redis, run in Docker. Custom modules cover blog, product reviews, wishlist, restock notifications, announcement bar, product media, invoices (pdfmake), Resend email, and Facebook auth. It also integrates Stripe payments, Google/Facebook login, S3 file storage, and PostHog analytics.
- Storefront commerce operations go through Nuxt `server/api/` handlers that call the backend's Medusa store API (`/store/*`, including custom routes in `apps/backend/src/api/store/`). The admin dashboard is served by the backend at `/app`.
- Product listing and detail, cart, checkout, accounts, and content have distinct pages and shared state; examine the relevant flow end to end, across both apps when a backend route is involved, before changing behavior.
- Consult the root and per-app `README.md`, `package.json`, `apps/storefront/nuxt.config.ts`, and `apps/backend/medusa-config.ts` for current details. Check the actual implementation before assuming an integration or feature works a particular way.
