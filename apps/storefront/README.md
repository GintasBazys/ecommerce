# Medusa Commerce

Medusa Commerce is a Nuxt 4 ecommerce storefront built for product discovery, account management, cart and checkout flows, and SEO-friendly catalog pages. The project combines a Vue-based frontend with Nuxt server routes that integrate with Medusa and other commerce services.

## Overview

- Mobile-first ecommerce storefront built with Nuxt 4 and Vue 3
- Product listing and category pages with filters, sorting, pagination, and structured data
- Product detail pages with image galleries, variants, pricing, reviews, and related products
- Cart, checkout, order completion, and account management flows
- Content pages including blog, FAQ, privacy, shipping, returns, about, and contact
- Analytics, cookie consent, bot protection, and sitemap support

## Tech Stack

- Nuxt 4
- Vue 3
- TypeScript
- Pinia
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Medusa APIs via Nuxt server routes
- Stripe
- Google Analytics 4
- Sentry
- Cloudflare Turnstile

## Main Application Areas

- `app/pages/`: storefront, category, product, cart, checkout, account, and content pages
- `app/components/`: UI for catalog, product details, cart, checkout, blog, shared controls, and layout sections
- `app/composables/`: reusable frontend logic such as pricing, category listings, cookie consent, and structured data
- `app/stores/`: Pinia stores for cart, customer, product, and region state
- `server/api/`: server routes for products, categories, cart, orders, account, blog, reviews, contact, search, and subscriptions
- `server/utils/`: Medusa proxy helpers, cart utilities, analytics helpers, and shared server-side logic
- `public/`: static assets, icons, images, manifest, and robots configuration

## Integrations

- Medusa for catalog, cart, region, customer, and order data
- Stripe for payment-related checkout flows
- Google Analytics 4 for shop analytics, loaded only after the shopper accepts analytics cookies
- Cloudflare Turnstile for bot protection on public-facing forms
- Mailchimp for newsletter subscriptions
- `@nuxtjs/sitemap` for dynamic sitemap generation

## Getting Started

This app is part of a pnpm workspace. Install dependencies once from the repository root, then start the storefront:

```bash
pnpm install
pnpm dev
```

The local development server runs at `http://127.0.0.1:3000`. It expects the Medusa backend from `apps/backend` to be running (`pnpm dev:backend`).

## Styling

Styles use Tailwind CSS v4 through the `@tailwindcss/vite` plugin; there is no PostCSS or SCSS setup. The entry stylesheet `app/assets/css/tailwind.css` imports Tailwind, declares the theme tokens (brand colors, label sizes, shadows) in its `@theme` block, and defines the shared `ui-*` component classes.

## Environment Variables

The app reads runtime configuration from `apps/storefront/.env` (copy `.env.example`). Each `runtimeConfig` value in `nuxt.config.ts` is set by the `NUXT_*` variable of the same name when the server starts, so the production image is built without them:

```bash
NUXT_MEDUSA_URL=                    # server-side Medusa URL
NUXT_PUBLIC_MEDUSA_URL=
NUXT_PUBLIC_PUBLISHABLE_KEY=
NUXT_PUBLIC_STRIPE_PUBLIC_KEY=
NUXT_PUBLIC_TURNSTILE_SITE_KEY=
NUXT_TURNSTILE_SECRET_KEY=
NUXT_SITE_NAME=Medusa Commerce
NUXT_PUBLIC_SITE_URL=
NUXT_MAILCHIMP_API_KEY=
NUXT_MAILCHIMP_AUDIENCE_ID=
NUXT_PUBLIC_GOOGLE_ANALYTICS_ID=    # G-XXXXXXXXXX; empty turns analytics off
NUXT_PUBLIC_SENTRY_DSN=             # your Sentry project's DSN; browser errors and CSP reports
NUXT_SENTRY_DSN=                    # optional; server errors fall back to the public DSN
```

## Available Scripts

Run from this directory, or from the repository root with `pnpm --filter @ecommerce/storefront <script>`:

```bash
pnpm run dev
pnpm run build
pnpm run preview
pnpm run lint
pnpm run lint:fix
pnpm run type-check
pnpm run test        # all Vitest projects (watch mode; `pnpm test` at the root runs once)
pnpm run test:unit
pnpm run test:nuxt
```

## Production

Build the application for production:

```bash
pnpm run build
```

Preview the production build locally:

```bash
pnpm run preview
```

## Docker

`apps/storefront/Dockerfile` is a multi-stage production build, and `apps/storefront/docker-compose.prod.yml` runs the storefront container. Both build from the **repository root** as the Docker context, so the image gets the workspace lockfile. `Dockerfile.dockerignore` limits that context to the workspace manifests and `apps/storefront`, and keeps env files out of the image.

Build the image directly (from the repository root):

```bash
docker build \
  -f apps/storefront/Dockerfile \
  -t medusa-commerce .
```

Run the container:

```bash
docker run --rm -p 3000:3000 \
  --env-file apps/storefront/.env.production \
  medusa-commerce
```

Or start it with Docker Compose (from the repository root):

```bash
docker compose -f apps/storefront/docker-compose.prod.yml up --build
```

Notes:

- The container serves the Nuxt production output on port `3000`.
- `docker-compose.prod.yml` expects an `apps/storefront/.env.production` file. It is git-ignored and supplied only at runtime.
- All runtime configuration (Medusa, Stripe, Google Analytics, Turnstile, site settings) comes from the environment file. The build arguments are `IMAGE_DOMAINS` and, to upload source maps to Sentry, `SENTRY_ORG` and `SENTRY_PROJECT` with the token as a build secret (see the `Dockerfile`). Never pass secrets as build arguments.
- `GET /api/health` answers 200 when the storefront reaches Medusa and 503 when it does not, for uptime monitors and deploys.

## TODO

- Product comparison.
- Returns/RMA portal.
- Buy-again/reorder from account orders.
- Payment methods in account.
- Better order lookup by display order number plus email/postal verification.
