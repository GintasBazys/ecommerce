# Production Dockerfile for Medusa
FROM node:20-alpine

WORKDIR /server

RUN npm install pnpm -g

COPY package.json pnpm-lock.yaml* ./

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm build
RUN mkdir -p public && cp -R .medusa/server/public/. public/

ENV NODE_ENV=production
ENV PORT=9000

EXPOSE 9000

ENTRYPOINT ["./start.sh"]
