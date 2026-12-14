# Hetzner deployment

The whole shop runs on one Hetzner Cloud **CX23** (2 vCPU, 4 GB RAM, 40 GB disk, x86) with Docker Compose and a 2 GB swap file. The memory limits in `docker-compose.yml` add up to about 3 GB; if the shop outgrows that (Medusa restarting, slow admin imports), rescale to a CX33 (8 GB) and raise them. Uploaded files (product images) and database backups live on a Hetzner **Storage Box**, not on the server disk.

```text
internet ──► Caddy :443 ──► shop domain ──► storefront (Nuxt) ──┐ internal network
                        └─► API domain ───► medusa (admin, OAuth, uploads) ◄┘
                                               ├─► postgres (volume postgres_data)
                                               └─► redis    (volume redis_data)
uploads: volume medusa_static = Storage Box sub-account over SMB 3 (encrypted),
         written by Medusa, served by Caddy at https://<API domain>/static/
backups: backup.sh ──rsync/SSH──► Storage Box main account (database dumps)
```

| File | Purpose |
| --- | --- |
| `docker-compose.yml` | The stack: Caddy, storefront, Medusa, Postgres, Redis |
| `Caddyfile` | HTTPS certificates, routing, security headers, uploads |
| `.env.example` | Domains, image tag, Postgres credentials, Storage Box uploads and backups (copy to `.env`) |
| `backend.env.example`, `storefront.env.example` | App settings (copy to `backend.env`, `storefront.env`) |
| `deploy.sh` | Pull a release, migrate, start, wait for health, roll back on failure |
| `backup.sh` | Nightly database dump to the Storage Box |

Images are built by GitHub Actions (`.github/workflows/deploy.yml`), never on the server: the admin dashboard build needs more memory than the server should spare.

## Choosing a location

Pick **Helsinki (hel1)** for the server and the Storage Box: it is the closest Hetzner location to Vilnius. Falkenstein (fsn1) or Nuremberg (nbg1) work too. Keep both in the same location.

The Storage Box is not S3-compatible object storage (it speaks SFTP, rsync, SMB and WebDAV). So Docker mounts a Storage Box sub-account into the stack over SMB: Medusa's local file provider writes uploads straight to the box, and Caddy serves them from the same mount. Nothing is stored on the server disk, so the server can be replaced without copying files. Keeping the server and the box in the same location keeps the mount fast; Caddy sends long cache headers so browsers rarely ask twice.

If the box is unreachable when the stack starts, the `medusa_static` volume cannot mount and Medusa and Caddy do not start; `docker compose up -d` again once the box is back.

## 1. Create the server

1. Hetzner Console: create a CX23 with Ubuntu 24.04 in your chosen location and add your SSH key.
2. Create a Cloud Firewall and attach it: allow inbound TCP 22, 80, 443 and UDP 443 only.
3. DNS: point the shop domain and the API domain (A and AAAA records) at the server. With Cloudflare, keep these two **DNS only** until the first deploy has its certificates; see [Cloudflare](#cloudflare). `www.` + the shop domain is the exception: Caddy has no `www` site, so that record must be **Proxied** from the start and redirected by Cloudflare.

## 2. Prepare the server

As root:

```bash
apt update && apt upgrade -y
apt install -y age ca-certificates cifs-utils curl rsync unattended-upgrades
curl -fsSL https://get.docker.com | sh

# A user for deploys, allowed to run Docker.
adduser --disabled-password --gecos "" deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
# Paste the public half of the GitHub Actions deploy key (see step 5):
nano /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys

install -d -o deploy -g deploy /opt/ecommerce

# A 2 GB swap file: a safety net for memory peaks (deploys briefly run a migration container next
# to the running Medusa), used only under pressure.
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
echo 'vm.swappiness=10' > /etc/sysctl.d/99-swappiness.conf && sysctl --system >/dev/null
```

Docker-published ports bypass `ufw`, which is why the Hetzner Cloud Firewall does the filtering. Only Caddy publishes ports in this stack.

## 3. Order the Storage Box

Order a Storage Box (BX11 is enough) in the same location as the server. In its settings:

1. Enable **SSH support** (for backups) and **SMB support**, and turn on **automatic snapshots** (for example daily, keeping 14): they are the backup for uploaded files.
2. Create a **sub-account** for uploads with SMB enabled and base directory `uploads`. Hetzner requires upper and lower case letters, digits and a special character; since the password is passed in the volume's mount options, avoid `,` `$` `'` `"` and spaces. For example: `echo "Up-$(openssl rand -hex 16)_x"`.
3. Put the sub-account's user name (`u123456-sub1`) and password in `.env` as `STORAGE_BOX_UPLOADS_USER` and `STORAGE_BOX_UPLOADS_PASSWORD`.

The main account receives the database dumps (see [Backups](#7-backups)); the sub-account can only see the uploads directory.

## 4. Configure the stack

Copy this folder's files to `/opt/ecommerce` (the first deploy does this too), then as `deploy`:

```bash
cd /opt/ecommerce
cp .env.example .env                       # domains, IMAGE_REPOSITORY, Postgres password, Storage Box
cp backend.env.example backend.env         # Medusa secrets, CORS, Stripe, Resend, OAuth
cp storefront.env.example storefront.env   # Nuxt keys and secrets
chmod 600 .env backend.env storefront.env
```

- Generate every secret with `openssl rand -hex 32`, and the Postgres password with `openssl rand -hex 24`.
- `STOREFRONT_PROXY_SECRET` (backend) and `NUXT_STOREFRONT_PROXY_SECRET` (storefront) must be the same value.
- `NUXT_ORDER_ACCESS_SECRET` is required; the storefront does not start without it.
- `NUXT_PUBLIC_PUBLISHABLE_KEY` comes from the Medusa admin (Settings > Publishable API keys) after the first start.
- A staging server uses this same stack with its own domains, database and Storage Box sub-account, Stripe test keys, and `NUXT_SITE_INDEXABLE=false` in `storefront.env` so search engines do not index it. Leave `NUXT_SITE_INDEXABLE` unset in production.

## 5. GitHub repository settings

- **Environment** `production`: add yourself as a required reviewer to approve each deploy.
- **Secrets**:
  - `HETZNER_HOST`: the server IP or hostname.
  - `HETZNER_SSH_USER`: `deploy`.
  - `HETZNER_SSH_KEY`: the private half of a new key pair (`ssh-keygen -t ed25519 -f hetzner-deploy -N ""`).
  - `HETZNER_KNOWN_HOSTS`: the output of `ssh-keyscan <server>`.
- **Variables**:
  - `HETZNER_DEPLOY_PATH`: `/opt/ecommerce` (the default).
  - `IMAGE_DOMAINS`: the API domain, so the storefront may optimize uploaded images.

The workflow logs in to GitHub Container Registry on the server with its own short-lived token, so the images can stay private.

## 6. First deploy

Run the **Deploy** workflow (Actions > Deploy > Run workflow), or merge the Version Packages pull request. It builds both images, copies the compose files, and runs `deploy.sh <commit SHA>`:

1. Pull the images.
2. Run `medusa db:migrate`.
3. Start everything and wait for the health checks.
4. Reload Caddy and record the tag in `.env`.

Then create the first admin user:

```bash
docker compose run --rm medusa node_modules/.bin/medusa user -e you@example.com -p '<password>'
```

The admin dashboard is at `https://<API domain>/app`.

To move data from an existing database, restore its dump before the first deploy's migrations, as in [Restore](#restore).

## 7. Backups

With SSH enabled on the Storage Box's main account, as root:

```bash
ssh-keygen -t ed25519 -f /root/.ssh/storagebox -N ""
cat /root/.ssh/storagebox.pub | ssh -p 23 u123456@u123456.your-storagebox.de install-ssh-key
crontab -e   # add: 15 3 * * * /opt/ecommerce/backup.sh >> /var/log/ecommerce-backup.log 2>&1
/opt/ecommerce/backup.sh   # run once to check
```

Set `STORAGE_BOX` and `STORAGE_BOX_KEY` in `.env` first. Dumps contain customer data, so encrypt them: on your own machine (not the server) run `age-keygen -o backup-key.txt`, store `backup-key.txt` in your password manager or another place separate from the Storage Box, and put the printed public key (`age1...`) in `.env` as `BACKUP_AGE_RECIPIENT`. The server can then write backups but not read them. Without it, `backup.sh` warns and writes plain dumps. Database dumps from the last 14 days (`BACKUP_KEEP_DAYS`) are kept on the server and on the box. Uploaded files are already on the box; its snapshots protect them against deletion.

### Restore

```bash
# Database (stop the apps first so nothing writes during the restore):
docker compose stop medusa storefront
# Encrypted dumps: decrypt first, with the private key copied to the server only for the restore.
age -d -i backup-key.txt backups/db/db-<stamp>.dump.age > backups/db/db-<stamp>.dump && shred -u backup-key.txt
docker compose cp backups/db/db-<stamp>.dump postgres:/tmp/restore.dump
docker compose exec postgres sh -c 'pg_restore --clean --if-exists --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB" /tmp/restore.dump'
docker compose up -d
rm -f backups/db/db-<stamp>.dump   # when it was decrypted above: do not leave a plain copy behind
```

Uploads: restore files from a Storage Box snapshot (Hetzner Console > Storage Box > Snapshots, or copy from the read-only `.zfs/snapshot/` directory over SFTP).

## Sample data

The seed scripts are safe to re-run: they only create what is missing and never change data edited in the admin. Run them one at a time (each starts a second Medusa process):

```bash
docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-catalog.js       # region, taxes, warehouse, shipping, categories, products, sale
docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-home-content.js  # homepage banners and SEO text
docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-blog.js          # blog categories and posts
docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-returns.js       # return reasons and the free return shipping option
```

The publishable API key used by the storefront must be linked to the default sales channel (Settings > Publishable API Keys), or products do not show.

## Cloudflare

Caddy gets its own Let's Encrypt certificates, so the Cloudflare proxy is optional for the shop and API domains. The `www` redirect is not: it is done by a Cloudflare redirect rule (step 5), and without one `www` does not work. To use the proxy:

1. Deploy once with the shop and API records on **DNS only**, and check that both load over HTTPS.
2. SSL/TLS: set the encryption mode to **Full (strict)**. Flexible causes a redirect loop; Full does not check the server's certificate.
3. Leave **Always Use HTTPS** off: Caddy already redirects, and certificate renewals reach Caddy over plain HTTP through Cloudflare.
4. Switch the shop and API records to **Proxied**.
5. Rules > Redirect Rules: add a rule for `(http.host eq "www.example.com")` that redirects with 301 to the dynamic target `concat("https://example.com", http.request.uri.path)`, preserving the query string. Caddy has no `www` site, so without this rule `www` returns 525.
6. SSL/TLS > Edge Certificates > HTTP Strict Transport Security: when enabled, Cloudflare replaces the Caddyfile's HSTS header, so set it to the same policy (max-age 12 months, include subdomains, preload). A max-age of 0 turns HSTS off.

The Caddyfile trusts `CF-Connecting-IP` only from [Cloudflare's IP ranges](https://www.cloudflare.com/ips/) and passes the visitor's IP on to the apps (Turnstile checks, logs). Update the list there if Cloudflare changes its ranges.

Optional hardening:

- **Accept web traffic only from Cloudflare**: in the Hetzner Cloud Firewall, limit TCP 80 and 443 and UDP 443 to Cloudflare's ranges (keep 22 open, ideally to your own IP). Then nobody can bypass Cloudflare by calling the server's IP. Every domain must stay proxied, or its certificate cannot renew.
- **Limit the admin to your IP**: Security > WAF > Custom rules, action Block, expression `(http.host eq "api.example.com" and (starts_with(http.request.uri.path, "/app") or starts_with(http.request.uri.path, "/admin") or starts_with(http.request.uri.path, "/auth/user")) and not ip.src in {203.0.113.10})`. Only effective together with the firewall rule above. For a changing home IP, Cloudflare Zero Trust Access (free for up to 50 users, sign-in by email code) on the same paths works better.

## Everyday commands

Run these from `/opt/ecommerce`:

| Task | Command |
| --- | --- |
| Status | `docker compose ps` |
| Logs | `docker compose logs -f medusa` (or `storefront`, `caddy`) |
| Roll back | set `IMAGE_TAG` in `.env` to an earlier commit SHA, then `docker compose up -d` |
| Restart one service | `docker compose restart storefront` |
| Database shell | `docker compose exec postgres psql -U medusa medusa` |

Logs are capped at 50 MB per container.
