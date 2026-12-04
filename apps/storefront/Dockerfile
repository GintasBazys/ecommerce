# Nuxt storefront image. Build context is the repository root:
#   docker build -f apps/storefront/Dockerfile .
FROM node:26-alpine AS base
WORKDIR /repo
# Node 25+ images no longer ship corepack; install the pinned pnpm directly.
RUN npm install -g pnpm@12.25.1

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/storefront/package.json apps/storefront/
RUN pnpm install --frozen-lockfile --filter @ecommerce/storefront...

FROM deps AS build
ARG STRIPE_PUBLIC_KEY
ARG NUXT_PUBLIC_STRIPE_PUBLIC_KEY
ENV STRIPE_PUBLIC_KEY=$STRIPE_PUBLIC_KEY
ENV NUXT_PUBLIC_STRIPE_PUBLIC_KEY=$NUXT_PUBLIC_STRIPE_PUBLIC_KEY
COPY apps/storefront apps/storefront
WORKDIR /repo/apps/storefront
RUN pnpm build

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NITRO_HOST=0.0.0.0
ENV NITRO_PORT=3000
COPY --from=build /repo/apps/storefront/.output ./.output
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
