# Production Dockerfile for Medusa
FROM node:22-alpine

WORKDIR /server

RUN npm install pnpm@10.33.0 -g

COPY package.json pnpm-lock.yaml* ./

RUN pnpm install --frozen-lockfile

COPY . .

ENV NODE_ENV=production
ENV PORT=9000

RUN NODE_OPTIONS=--max-old-space-size=4096 pnpm build
RUN mkdir -p public && cp -R .medusa/server/public/. public/

EXPOSE 9000

ENTRYPOINT ["./start.sh"]
