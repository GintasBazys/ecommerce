# Nuxt storefront image. Build context is the repository root:
#   docker build -f apps/storefront/Dockerfile .
FROM node:26-alpine AS base
WORKDIR /repo
# Node 25+ images no longer ship corepack; install the pnpm version pinned in package.json.
COPY package.json ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")"

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/storefront/package.json apps/storefront/
RUN pnpm install --frozen-lockfile --filter @ecommerce/storefront...

FROM deps AS build
# Extra image hosts for @nuxt/image, comma separated (for example the backend domain serving uploads).
# Read at build time by nuxt.config.ts.
ARG IMAGE_DOMAINS
ENV IMAGE_DOMAINS=$IMAGE_DOMAINS
COPY apps/storefront apps/storefront
# Source maps go to Sentry during the build when all three are given. The token is a build secret, so it is
# in no image layer: docker build --secret id=sentry_auth_token,env=SENTRY_AUTH_TOKEN ...
ARG SENTRY_ORG
ARG SENTRY_PROJECT
WORKDIR /repo/apps/storefront
RUN --mount=type=secret,id=sentry_auth_token,env=SENTRY_AUTH_TOKEN pnpm build

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NITRO_HOST=0.0.0.0
ENV NITRO_PORT=3000
COPY --from=build --chown=node:node /repo/apps/storefront/.output ./.output
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
