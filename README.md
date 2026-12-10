# Medusa Commerce

Monorepo for the Medusa Commerce shop: a Nuxt 4 storefront and the Medusa v2 backend it talks to.

| App | Path | Package | Docs |
| --- | --- | --- | --- |
| Storefront (Nuxt 4, Vue 3, Pinia, Tailwind v4) | `apps/storefront` | `@ecommerce/storefront` | [README](apps/storefront/README.md) |
| Backend (Medusa v2, Postgres, Redis, Docker) | `apps/backend` | `@ecommerce/backend` | [README](apps/backend/README.md) |

## Requirements

- Node.js 26 and pnpm 12.25.1 (`.nvmrc`, `mise.toml`, root `package.json`)
- Docker with Compose (the backend runs in containers)

## Getting started

```bash
pnpm install
cp apps/backend/.env.example apps/backend/.env         # fill in values
cp apps/storefront/.env.example apps/storefront/.env   # fill in values
pnpm dev:backend                                       # Medusa + Redis in Docker on :9000 (admin at /app)
pnpm dev                                               # storefront on http://127.0.0.1:3000
```

Run migrations inside the backend container:

```bash
docker compose -f apps/backend/docker-compose.yml exec medusa pnpm medusa db:migrate
```

## Workspace commands

| Command | What it does |
| --- | --- |
| `pnpm dev` / `pnpm dev:backend` / `pnpm backend:down` | Start storefront / start backend containers / stop them |
| `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build` | Run across both apps |
| `pnpm --filter @ecommerce/<app> <script>` | Run a script in one app |

## Environment files

Each app keeps its env files next to its code (`apps/*/.env`, `.env.production`). They are git-ignored, excluded from Docker build contexts, and supplied to containers only at runtime. Only `.env.example` templates are committed.

## Deployment

Production runs on one Hetzner Cloud server with Docker Compose and Caddy; see [deploy/hetzner](deploy/hetzner/README.md). Merging the Version Packages pull request tags the release, then runs the checks, builds both images and deploys them (`release-tag.yml` calls `.github/workflows/deploy.yml`; it can also be run by hand); pull requests run the checks (`ci.yml`).

## Releases

Changes are versioned with [Changesets](.changeset/README.md). The release workflow tags `v<storefront version>` when the version pull request merges.
