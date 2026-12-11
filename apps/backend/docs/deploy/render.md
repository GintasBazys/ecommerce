# Render Deployment Checklist

Use this checklist to deploy this Medusa backend to Render with:

- Supabase for PostgreSQL
- Render Key Value or Upstash for Redis
- Render for the app runtime
- A Render persistent disk for uploads

## Before You Deploy

- Confirm `pnpm build` passes locally.
- Confirm Supabase PostgreSQL is reachable from Render.
- Confirm Redis is provisioned, either in Render Key Value or Upstash.

## Supabase

- Open the Supabase project.
- Copy the PostgreSQL connection string from the `Connect` panel.
- Prefer the direct connection string or session pooler.
- Do not use the transaction pooler for this long-lived Medusa container.

Set these Render environment variables:

```env
DATABASE_URL=postgresql://...
DATABASE_SSL=true
```

## Redis

This backend needs Redis. You can use either Render Key Value or Upstash.

### Option A: Render Key Value

- Create a Render Key Value instance in the same region as your web service.
- Allow internal connections only.
- Use its internal connection string for `CACHE_REDIS_URL`.

Set this Render environment variable if you configure it manually:

```env
CACHE_REDIS_URL=redis://...
```

### Option B: Upstash

- Copy the Redis connection string from Upstash.

Set this Render environment variable:

```env
CACHE_REDIS_URL=redis://...
```

## Uploads

Medusa stores uploaded files with its local file provider in `/app/static` and serves them at `<MEDUSA_BACKEND_URL>/static`. Render wipes the filesystem on every deploy, so `render.yaml` mounts a 1 GB persistent disk there (paid instance types only). A service with a disk cannot run more than one instance, and deploys briefly stop the old instance before the new one starts.

## Render Web Service Settings

Create a new **Web Service** in Render.

Use these settings:

- Runtime: `Docker`
- Docker build context: `.` (repository root)
- Dockerfile path: `./apps/backend/Dockerfile`
- Docker command override: leave empty
- Instance type: `Starter` or the instance size you want
- Port: `9000`
- Health check path: `/health`

Important runtime choice:

- Set `WORKER_MODE=shared`

This backend should run in shared mode on a single Render web service so the Medusa server and worker run in one process.

## Required Render Environment Variables

Set these in the Render dashboard:

```env
NODE_ENV=production
PORT=9000
WORKER_MODE=shared
DATABASE_URL=postgresql://...
DATABASE_SSL=true
CACHE_REDIS_URL=redis://...
JWT_SECRET=replace-me
COOKIE_SECRET=replace-me
STOREFRONT_PROXY_SECRET=replace-me # same value as the storefront NUXT_STOREFRONT_PROXY_SECRET
MEDUSA_BACKEND_URL=https://your-service-name.onrender.com
STORE_CORS=https://your-storefront-domain
ADMIN_CORS=https://your-admin-domain
AUTH_CORS=https://your-storefront-domain,https://your-admin-domain
```

Add any app-specific optional variables you use in this repo, such as:

- `STRIPE_API_KEY`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `SUPPORT_EMAIL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_CALLBACK_URL`
- `FACEBOOK_CLIENT_ID`
- `FACEBOOK_CLIENT_SECRET`
- `FACEBOOK_CALLBACK_URL`
- `POSTHOG_API_KEY`
- `POSTHOG_HOST`

## Blueprint Option

The repository root includes a sample `render.yaml` Blueprint for creating the web service. It intentionally leaves secrets and external service URLs unsynced so you can provide them safely in Render.

The Blueprint also creates a Render Key Value instance and wires `CACHE_REDIS_URL` from it automatically.

If you use the Blueprint:

- create a new Blueprint in Render
- point it at this repository
- review `render.yaml`
- fill in all `sync: false` variables during setup

## First Deploy

- Trigger the first deployment.
- Wait for build and deploy logs to finish.
- Open the Render service URL.
- Confirm the service becomes healthy.

## After Deploy

- Test the admin at `https://your-service-name.onrender.com/app`.
- Test a store API route like `GET /store/products`.
- Test Redis-backed features that rely on background jobs.
- Upload a product image and check that it still loads after the next deploy.

## Common Failure Checks

- If boot fails early, verify `DATABASE_URL`, `CACHE_REDIS_URL`, `JWT_SECRET`, and `COOKIE_SECRET` are set.
- If database connection fails, switch to a Supabase direct connection or session pooler.
- If uploaded images do not load, verify `MEDUSA_BACKEND_URL` and that the disk is mounted at `/app/static`.
- If auth redirects are wrong, verify `MEDUSA_BACKEND_URL`, `STORE_CORS`, `ADMIN_CORS`, and `AUTH_CORS`.
- If background work is not processed, verify `WORKER_MODE=shared`.
