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
- PostHog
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
- PostHog for product analytics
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

Styles use Tailwind CSS v4 through the `@tailwindcss/vite` plugin; there is no PostCSS or SCSS setup. The entry stylesheet `app/assets/css/tailwind.css` imports Tailwind, loads the theme tokens (brand colors, label sizes, radii, shadows) from `tailwind.config.ts` with `@config`, and defines the shared `ui-*` component classes.

## Environment Variables

The app reads runtime configuration from `apps/storefront/.env` (copy `.env.example`). Variables read in `nuxt.config.ts` include:

```bash
NUXT_MEDUSA_URL=                    # server-side Medusa URL
NUXT_PUBLIC_MEDUSA_URL=
NUXT_PUBLIC_PUBLISHABLE_KEY=
NUXT_PUBLIC_STRIPE_PUBLIC_KEY=
NUXT_PUBLIC_TURNSTILE_SITE_KEY=
NUXT_TURNSTILE_SECRET_KEY=
SITE_NAME=Medusa Commerce
NUXT_PUBLIC_SITE_URL=
MAILCHIMP_API_KEY=
MAILCHIMP_AUDIENCE_ID=
NUXT_PUBLIC_POSTHOG_PROJECT_TOKEN=  # or NUXT_PUBLIC_POSTHOG_PUBLIC_KEY
NUXT_PUBLIC_POSTHOG_HOST=           # defaults to https://eu.i.posthog.com
NUXT_PUBLIC_SENTRY_DSN=
NUXT_SENTRY_DSN=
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
  --build-arg NUXT_PUBLIC_STRIPE_PUBLIC_KEY=your_public_stripe_key \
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
- `NUXT_PUBLIC_STRIPE_PUBLIC_KEY` is passed as a build argument during image creation. Never pass secrets as build arguments.
- Runtime configuration such as Medusa, PostHog, Turnstile, and site settings should be provided through the environment file.

## TODO

- Product comparison.
- Returns/RMA portal.
- Buy-again/reorder from account orders.
- Payment methods in account.
- Better order lookup by display order number plus email/postal verification.
- Search refinement: sort, filters, total count, pagination/load-more.
