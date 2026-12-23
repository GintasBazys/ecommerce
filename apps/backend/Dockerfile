# Medusa backend image. Build context is the repository root:
#   docker build -f apps/backend/Dockerfile .
#
# Stages:
# - build: installs every dependency and runs `medusa build` (server + admin dashboard).
# - prod-deps: a standalone copy of the backend with production dependencies only (`pnpm deploy`).
# - runner (default): the compiled server from .medusa/server on top of prod-deps, run as `node`.
#   Production (deploy/hetzner) uses this target; migrations run with
#   `docker compose run --rm medusa node_modules/.bin/medusa db:migrate` (deploy/hetzner/deploy.sh).
# The development compose file builds the `build` stage and live-mounts the source instead.
FROM node:26-alpine AS base
WORKDIR /repo
# Node 25+ images no longer ship corepack; install the pnpm version pinned in package.json.
COPY package.json ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")"

FROM base AS build
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/
RUN pnpm install --frozen-lockfile --filter @ecommerce/backend...
COPY apps/backend apps/backend
WORKDIR /repo/apps/backend
ENV PORT=9000
# The admin dashboard build is memory hungry; build in CI, not on a small server.
RUN NODE_ENV=production NODE_OPTIONS=--max-old-space-size=4096 pnpm build
ENTRYPOINT ["./start.sh"]

FROM base AS prod-deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/
RUN pnpm --filter @ecommerce/backend deploy --legacy --prod /app

FROM node:26-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=9000
COPY --from=prod-deps --chown=node:node /app ./
COPY --from=build --chown=node:node /repo/apps/backend/.medusa/server ./
# Uploaded files (Medusa's local file provider). Production mounts a volume here; creating the
# folder in the image makes a new volume start out owned by `node`.
RUN mkdir -p /app/static && chown node:node /app/static
USER node
EXPOSE 9000
CMD ["node_modules/.bin/medusa", "start"]
