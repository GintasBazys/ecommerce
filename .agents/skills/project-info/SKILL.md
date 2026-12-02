---
name: project-info
description: Describes the Medusa Commerce storefront, its technology stack, and integrations. Use when planning or implementing changes that need project context.
---

# Project information

- Medusa Commerce is a Nuxt 4 storefront for product discovery, catalog browsing, accounts, cart, checkout, and content pages.
- The application uses Vue 3, TypeScript, Pinia, Tailwind CSS, and Nuxt server routes. It requires Node.js `>=26.0.0 <27` and pins `pnpm@12.25.1` in `package.json`.
- Integrations include Medusa, Stripe, PostHog, Sentry, Cloudflare Turnstile, and Mailchimp. Nuxt modules provide image handling, sitemap, and robots support.
- The storefront supports English (`en`, default) and Lithuanian (`lt`); route slugs are translated as well as UI messages. Regional selection is separate from language selection and affects country, cart, and pricing behavior.
- Backend commerce operations go through Nuxt `server/api/` handlers and Medusa store APIs. Medusa is an external dependency, not a backend implemented in this repository.
- Product listing and detail, cart, checkout, accounts, and content have distinct pages and shared state; examine the relevant flow end to end before changing its behavior.
- Consult `README.md`, `package.json`, and `nuxt.config.ts` for current details. Check actual implementation before assuming an integration or feature works a particular way.
