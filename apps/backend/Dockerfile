# Medusa backend image. Build context is the repository root:
#   docker build -f apps/backend/Dockerfile .
FROM node:26-alpine

WORKDIR /repo

# Node 25+ images no longer ship corepack; install the pinned pnpm directly.
RUN npm install -g pnpm@12.25.1

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/backend/package.json apps/backend/

RUN pnpm install --frozen-lockfile --filter @ecommerce/backend...

COPY apps/backend apps/backend

WORKDIR /repo/apps/backend

ENV NODE_ENV=production
ENV PORT=9000

RUN NODE_OPTIONS=--max-old-space-size=4096 pnpm build
RUN mkdir -p public && cp -R .medusa/server/public/. public/

EXPOSE 9000

ENTRYPOINT ["./start.sh"]
