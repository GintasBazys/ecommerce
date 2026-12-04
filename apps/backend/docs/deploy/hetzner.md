# Hetzner CPX Deployment (Ubuntu + Local Redis)

Use this guide to deploy this Medusa backend on a fresh Hetzner Cloud Ubuntu server with:

- local PostgreSQL in Docker
- local Redis in Docker
- domain + HTTPS reverse proxy

## 1) Hetzner Console Setup

Before SSH-ing into the server:

- Create a Cloud Firewall and attach it to the server.
- Allow inbound TCP ports: `22`, `9000`.
- Keep Postgres private: do not open `5432`.
- Keep Redis private: do not open `6379`.

## 2) First Boot on Ubuntu Server

SSH into the server as root or a sudo user:

```bash
ssh root@SERVER_IP
```

Install Docker and Docker Compose plugin:

```bash
apt update && apt upgrade -y
apt install -y ca-certificates curl gnupg git
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo \"$VERSION_CODENAME\") stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null
apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable docker
systemctl start docker
```

Verify install:

```bash
docker --version
docker compose version
```

## 3) Clone Project and Prepare Env

```bash
git clone <YOUR_REPO_URL>
cd <repo>/apps/backend
cp .env.example .env.production
```

Edit `.env.production` and set at least:

```env
NODE_ENV=production
PORT=9000
WORKER_MODE=shared

POSTGRES_DB=medusa
POSTGRES_USER=medusa
POSTGRES_PASSWORD=replace-with-strong-password

DATABASE_URL=postgresql://medusa:replace-with-strong-password@postgres:5432/medusa
DATABASE_SSL=false

CACHE_REDIS_URL=redis://redis:6379
EVENTS_REDIS_URL=redis://redis:6379

JWT_SECRET=replace-with-long-random-secret
COOKIE_SECRET=replace-with-long-random-secret

MEDUSA_BACKEND_URL=https://api.medusa-commerce.de
STORE_CORS=https://medusa-commerce.de
ADMIN_CORS=https://api.medusa-commerce.de
AUTH_CORS=https://medusa-commerce.de,https://api.medusa-commerce.de
```

In this setup Redis is local and private inside Docker network.

## 4) Start the Production Stack

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

Check containers:

```bash
docker compose -f docker-compose.prod.yml ps
```

## 5) Run DB Migrations

```bash
docker compose -f docker-compose.prod.yml run --rm medusa npx medusa db:migrate
```

## 6) Verify Application

Health check:

```bash
curl https://api.medusa-commerce.de/health
```

Admin:

- `https://api.medusa-commerce.de/app`

Store API smoke test:

```bash
curl https://api.medusa-commerce.de/store/products
```

## 7) Database Migration From Existing Remote Postgres

If your current environment is on Supabase (or any external Postgres), migrate data into local Postgres:

1. Export from old database on your local machine:

```bash
pg_dump --format=custom --no-owner --no-privileges "$OLD_DATABASE_URL" > medusa.dump
```

2. Upload dump to server:

```bash
scp medusa.dump root@SERVER_IP:/root/medusa.dump
```

3. Restore into local Postgres container:

```bash
docker compose -f docker-compose.prod.yml cp /root/medusa.dump postgres:/tmp/medusa.dump
docker compose -f docker-compose.prod.yml exec postgres sh -lc 'pg_restore --clean --if-exists --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB" /tmp/medusa.dump'
```

4. Run Medusa migrations after restore:

```bash
docker compose -f docker-compose.prod.yml run --rm medusa npx medusa db:migrate
```

## 8) Logs and Common Commands

Tail logs:

```bash
docker compose -f docker-compose.prod.yml logs -f medusa
```

Restart app only:

```bash
docker compose -f docker-compose.prod.yml restart medusa
```

Stop everything:

```bash
docker compose -f docker-compose.prod.yml down
```

## 9) Important Production Notes

- Running directly on `http://SERVER_IP:9000` is fine temporarily.
- Rotate any old secrets copied from previous environments.
- Back up Docker volume `postgres_data` regularly.
- Back up Docker volume `redis_data` regularly if you need Redis persistence.
