<p align="center">
  <a href="https://www.medusajs.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://user-images.githubusercontent.com/59018053/229103275-b5e482bb-4601-46e6-8142-244f531cebdb.svg">
    <source media="(prefers-color-scheme: light)" srcset="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    <img alt="Medusa logo" src="https://user-images.githubusercontent.com/59018053/229103726-e5b529a3-9b3f-4970-8a1f-c6af37f087bf.svg">
    </picture>
  </a>
</p>
<h1 align="center">
  Medusa
</h1>

<h4 align="center">
  <a href="https://docs.medusajs.com">Documentation</a> |
  <a href="https://www.medusajs.com">Website</a>
</h4>

<p align="center">
  Building blocks for digital commerce
</p>
<p align="center">
  <a href="https://github.com/medusajs/medusa/blob/master/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
    <a href="https://www.producthunt.com/posts/medusa"><img src="https://img.shields.io/badge/Product%20Hunt-%231%20Product%20of%20the%20Day-%23DA552E" alt="Product Hunt"></a>
  <a href="https://discord.gg/xpCwq3Kfn8">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
  <a href="https://twitter.com/intent/follow?screen_name=medusajs">
    <img src="https://img.shields.io/twitter/follow/medusajs.svg?label=Follow%20@medusajs" alt="Follow @medusajs" />
  </a>
</p>

## Compatibility

This starter is compatible with versions >= 1.8.0 of `@medusajs/medusa`. 

## Getting Started

Visit the [Quickstart Guide](https://docs.medusajs.com/learn) to set up a server.

Visit the [Docs](https://docs.medusajs.com/learn#get-started) to learn more about our system requirements.

## Deployment

This backend supports Docker-based deployment with:

- PostgreSQL
- Redis
- Medusa running in a single `WORKER_MODE=shared` process

### Required environment variables

Set these in your runtime environment:

```env
NODE_ENV=production
PORT=9000
WORKER_MODE=shared
DATABASE_URL=postgresql://...
DATABASE_SSL=true
CACHE_REDIS_URL=redis://...
JWT_SECRET=...
COOKIE_SECRET=...
STORE_CORS=https://your-storefront-domain
ADMIN_CORS=https://your-admin-domain
AUTH_CORS=https://your-storefront-domain,https://your-admin-domain
MEDUSA_BACKEND_URL=https://your-backend-url
```

Notes:

- Use a direct PostgreSQL connection string for `DATABASE_URL`.
- Set `DATABASE_SSL=true` for managed/cloud Postgres and `DATABASE_SSL=false` for local Postgres in Docker.
- Set `CACHE_REDIS_URL` and optionally `EVENTS_REDIS_URL` to your Redis instance.
- Run with `WORKER_MODE=shared` so the server and worker run in one process.
- Health check path is `/health`.

### File storage

This project uploads files, so local storage is only safe for development. For production, configure an S3-compatible provider by setting:

```env
S3_FILE_URL=https://your-public-files-base-url
S3_REGION=...
S3_BUCKET=...
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_ENDPOINT=
S3_PREFIX=
S3_FORCE_PATH_STYLE=false
```

If you use IAM-based auth instead of access keys, set:

```env
S3_AUTHENTICATION_METHOD=s3-iam-role
```

Without S3 configured, Medusa falls back to the local file provider, which is not reliable on Render's ephemeral filesystem.

### Hetzner checklist

For a fresh Hetzner Ubuntu server setup (local Postgres + local Redis in Docker), use [`docs/deploy/hetzner.md`](docs/deploy/hetzner.md).

### Render checklist

Render-specific steps are still available in [`docs/deploy/render.md`](docs/deploy/render.md).

### Render Blueprint

This repo also includes a sample [`render.yaml`](render.yaml) Blueprint for creating the web service and a Render Key Value instance in Render.

## What is Medusa

Medusa is a set of commerce modules and tools that allow you to build rich, reliable, and performant commerce applications without reinventing core commerce logic. The modules can be customized and used to build advanced ecommerce stores, marketplaces, or any product that needs foundational commerce primitives. All modules are open-source and freely available on npm.

Learn more about [Medusa’s architecture](https://docs.medusajs.com/learn/advanced-development/architecture/overview) and [commerce modules](https://docs.medusajs.com/learn/basics/commerce-modules) in the Docs.

## Roadmap, Upgrades & Plugins

You can view the planned, started and completed features in the [Roadmap discussion](https://github.com/medusajs/medusa/discussions/categories/roadmap).

Follow the [Upgrade Guides](https://docs.medusajs.com/upgrade-guides/) to keep your Medusa project up-to-date.

Check out all [available Medusa plugins](https://medusajs.com/plugins/).

## Community & Contributions

The community and core team are available in [GitHub Discussions](https://github.com/medusajs/medusa/discussions), where you can ask for support, discuss roadmap, and share ideas.

Join our [Discord server](https://discord.com/invite/medusajs) to meet other community members.

## Other channels

- [GitHub Issues](https://github.com/medusajs/medusa/issues)
- [Twitter](https://twitter.com/medusajs)
- [LinkedIn](https://www.linkedin.com/company/medusajs)
- [Medusa Blog](https://medusajs.com/blog/)
