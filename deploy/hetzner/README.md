# Hetzner deployment

The whole shop runs on one Hetzner Cloud **CX23** (2 vCPU, 4 GB RAM, 40 GB disk, x86) with Docker Compose and a 2 GB swap file. The memory limits in `docker-compose.yml` add up to about 3.1 GB; if the shop outgrows that (Medusa restarting, slow admin imports), rescale to a CX33 (8 GB) and raise them. Uploaded files (product images) and database backups live on a Hetzner **Storage Box**, not on the server disk.

```text
internet ──► Caddy :443 ──► shop domain ──► storefront (Nuxt) ──┐ internal network
                        └─► API domain ───► medusa (admin, OAuth, uploads) ◄┘
                                               ├─► postgres (volume postgres_data)
                                               ├─► redis    (sessions and events, volume redis_data)
                                               └─► redis-cache (query cache, nothing on disk)
uploads: volume medusa_static = Storage Box sub-account over SMB 3 (encrypted),
         written by Medusa, served by Caddy at https://<API domain>/static/
backups: backup.sh ──rsync/SSH──► Storage Box main account (database dumps)
```

| File | Purpose |
| --- | --- |
| `docker-compose.yml` | The stack: Caddy, storefront, Medusa, Postgres, two Redis servers |
| `Caddyfile` | HTTPS certificates, routing, security headers, uploads |
| `.env.example` | Domains, image tag, Postgres credentials, Storage Box uploads and backups (copy to `.env`) |
| `backend.env.example`, `storefront.env.example` | App settings (copy to `backend.env`, `storefront.env`) |
| `deploy.sh` | Pull a release, dump the database, migrate, start, wait for health and readiness, roll back on failure |
| `dump-db.sh` | Dumps the database into a folder, for the two scripts around it |
| `backup.sh` | Nightly database dump to the Storage Box |
| `restore-drill.sh` | Proves that a dump can be restored, on your own machine |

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
- `STRIPE_WEBHOOK_SECRET` is required; `deploy.sh` stops without it. See [Stripe webhook](#stripe-webhook).
- `SENTRY_DSN` in `backend.env` and `NUXT_PUBLIC_SENTRY_DSN` in `storefront.env` turn on error reporting; use one Sentry project per app. Neither app sends cookies, headers, request bodies, query strings or user details, and the backend also removes SQL values and email addresses from error messages (`apps/backend/src/lib/error-reporting.ts`, `apps/storefront/shared/sentry.ts`). A new kind of error can still name a customer in its text, so also keep **Data Scrubbing** on in the Sentry projects.
- A staging server uses this same stack with its own domains, database and Storage Box sub-account, Stripe test keys, `SENTRY_ENVIRONMENT=staging` in `backend.env` and `NUXT_PUBLIC_SENTRY_ENVIRONMENT=staging` in `storefront.env`, and `NUXT_SITE_INDEXABLE=false` in `storefront.env` so search engines do not index it. Leave `NUXT_SITE_INDEXABLE` unset in production.

### Stripe webhook

Stripe tells Medusa about every payment, so an order is placed even when the shopper's browser closes or loses its connection right after paying.

1. Stripe Dashboard (in the same mode, live or test, as `STRIPE_API_KEY`): Developers > Webhooks > add an endpoint.
2. URL: `https://<API domain>/hooks/payment/stripe_stripe`.
3. Events: `payment_intent.succeeded`, `payment_intent.amount_capturable_updated`, `payment_intent.payment_failed` and `payment_intent.partially_funded`.
4. Put the endpoint's signing secret (`whsec_...`) in `backend.env` as `STRIPE_WEBHOOK_SECRET`.

After a change of Stripe account, or from test to live keys, carts with a payment from the old account can no longer be changed or paid for: Medusa cannot cancel a payment its key does not know. Change keys while no cart is open, or delete the open carts afterwards.

Locally, this prints a secret for `apps/backend/.env`; without one, only webhooks do not work:

```bash
stripe listen --events payment_intent.succeeded,payment_intent.amount_capturable_updated,payment_intent.payment_failed,payment_intent.partially_funded --forward-to localhost:9000/hooks/payment/stripe_stripe
```

## 5. GitHub repository settings

- **Environment** `production` (Settings > Environments): add yourself as a required reviewer to approve each deploy, and add these **environment secrets**. The deploy user is as good as root on the server, so its key must not be a repository secret: every workflow run could read it there, without your approval. Leave **Deployment branches and tags** unrestricted: GitHub counts a release as a deployment of `changeset-release/master`, so a limit to `master` blocks it.
  - `HETZNER_HOST`: the server IP or hostname.
  - `HETZNER_SSH_USER`: `deploy`.
  - `HETZNER_SSH_KEY`: the private half of a new key pair (`ssh-keygen -t ed25519 -f hetzner-deploy -N ""`).
  - `HETZNER_KNOWN_HOSTS`: the output of `ssh-keyscan <server>`.
- **Repository secrets**:
  - `SENTRY_AUTH_TOKEN` (optional): a Sentry organization token, to upload the storefront's source maps so browser errors show real file names and lines. It is passed to the image build as a build secret and ends up in no image layer.
  - `E2E_STRIPE_SECRET_KEY` (optional): a Stripe **test mode** secret key, for the E2E tests that prepare a payment or place an order. They are skipped without it.
- **Repository variables**:
  - `HETZNER_DEPLOY_PATH`: `/opt/ecommerce` (the default).
  - `IMAGE_DOMAINS`: the API domain, so the storefront may optimize uploaded images. Never the shop domain: the optimizer could then be made to call itself over and over.
  - `SENTRY_ORG` and `SENTRY_PROJECT`: the slugs of the storefront's Sentry project (with `SENTRY_AUTH_TOKEN`).
  - `E2E_STRIPE_PUBLIC_KEY`: the publishable key of the same Stripe test account (with `E2E_STRIPE_SECRET_KEY`).

The last two groups are repository-level because the build and test jobs do not run in the `production` environment. `HETZNER_DEPLOY_PATH` and `IMAGE_DOMAINS` must be variables: the workflow does not read secrets with those names.

Workflow actions are pinned to commit SHAs; Dependabot (`.github/dependabot.yml`) opens a pull request when there are newer ones. Every deploy first runs the CI workflow, including the E2E tests, so a failing test stops it.

The workflow logs in to GitHub Container Registry on the server with its own short-lived token, so the images can stay private.

## 6. First deploy

Run the **Deploy** workflow (Actions > Deploy > Run workflow), or merge the Version Packages pull request. It builds both images, copies the compose files, and runs `deploy.sh <commit SHA>`:

1. Check the new Caddyfile and pull the images.
2. Dump the database to `pre-deploy/` (the last three dumps are kept there, on the server only).
3. Run `medusa db:migrate`.
4. Start everything, wait for the health checks and for the storefront to reach Medusa (`/api/health`), and reload Caddy.
5. Record the tag in `.env` and remove the images of all releases but this one and the one before it.

### When a deploy fails

The output of the last deploy is in `deploy.log` on the server. A deploy goes on there when the workflow is cancelled or loses its connection.

`deploy.sh` puts the previous `docker-compose.yml` and `Caddyfile` back. If the migrations had already begun, it also starts the previous release again and waits until that is healthy. The database keeps the new migrations. They normally only add things, which the previous release ignores. If it can't work with them, restore the newest dump in `pre-deploy/` as in [Restore](#restore), without the migration step. Orders placed after that dump are lost, so look at the logs first.

### First admin user

Create it once the stack runs:

```bash
docker compose run --rm medusa node_modules/.bin/medusa user -e you@example.com -p '<password>'
```

The admin dashboard is at `https://<API domain>/app`.

To move data from an existing database, restore its dump before the first deploy's migrations, as in [Restore](#restore). A dump made by a newer Postgres does not restore here: the server runs Postgres 16 and the development stack 17.

### Health checks

| Check | Proves | Used by |
| --- | --- | --- |
| Storefront `/robots.txt` | The Nuxt server answers. It never asks Medusa, because restarting the storefront does not fix Medusa | Container health check |
| Medusa `/health` | Medusa started: it answers only once the database, Redis and every module have loaded. It does not notice a database lost later | Container health check |
| Postgres `pg_isready`, Redis `ping` | Each one answers | Container health checks |
| Storefront `/api/health` | The storefront reaches Medusa: 200, or 503 when it does not | `deploy.sh`, and your uptime monitor |

Point an external uptime monitor at `https://<shop domain>/api/health`, and at a category page to notice a lost database.

## 7. Backups

With SSH enabled on the Storage Box's main account, as root:

```bash
ssh-keygen -t ed25519 -f /root/.ssh/storagebox -N ""
cat /root/.ssh/storagebox.pub | ssh -p 23 u123456@u123456.your-storagebox.de install-ssh-key
crontab -e   # add: 15 3 * * * /opt/ecommerce/backup.sh >> /var/log/ecommerce-backup.log 2>&1
/opt/ecommerce/backup.sh   # run once to check
```

Set `STORAGE_BOX` and `STORAGE_BOX_KEY` in `.env` first. Dumps contain customer data, so encrypt them: on your own machine (not the server) run `age-keygen -o backup-key.txt`, store `backup-key.txt` in your password manager or another place separate from the Storage Box, and put the printed public key (`age1...`) in `.env` as `BACKUP_AGE_RECIPIENT`. The server can then write backups but not read them. Without it, `backup.sh` warns and writes plain dumps. Database dumps from the last 14 days (`BACKUP_KEEP_DAYS`) are kept on the server and on the box. Nothing is deleted from the box until the server has dumps of that many days itself, so a rebuilt server does not erase the history. Uploaded files are already on the box; its snapshots protect them against deletion.

### Restore drill

A backup counts only once it has been restored. Do this before launch and every few months, on your own machine (it needs Docker and `age`): the private key then never touches the server.

```bash
rsync -a -e "ssh -p 23" u123456@u123456.your-storagebox.de:ecommerce/db/ ./drill/
deploy/hetzner/restore-drill.sh drill/db-<stamp>.dump.age backup-key.txt
rm -r ./drill
```

The script restores the dump into a throwaway in-memory Postgres 16 container without network access, then prints the number of products, customers, orders and translations and the newest order. Compare them with the admin, and record the date, the age of the dump and the time it took in the evidence log of `PRODUCTION_CHECKLIST.md`. It stops with an error for a wrong key or an incomplete dump.

Uploads: open a file or two from the newest Storage Box snapshot as well.

### Restore

Check the dump with the [restore drill](#restore-drill) first: the steps below delete the current database. If it still answers, run `./backup.sh` before you start.

```bash
# Database (stop the apps first so nothing writes during the restore):
docker compose stop medusa storefront
# Encrypted dumps: decrypt first, with the private key copied to the server only for the restore.
age -d -i backup-key.txt backups/db/db-<stamp>.dump.age > backups/db/db-<stamp>.dump && shred -u backup-key.txt
docker compose cp backups/db/db-<stamp>.dump postgres:/tmp/restore.dump
# Into a new, empty database. `pg_restore --clean` over the old one fails halfway, and leaves old rows behind, once a
# newer release has added tables that refer to existing ones.
docker compose exec postgres sh -c 'dropdb --force -U "$POSTGRES_USER" "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
docker compose exec postgres sh -c 'pg_restore --exit-on-error --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB" /tmp/restore.dump'
docker compose exec postgres rm /tmp/restore.dump
# Migrations of releases newer than the dump:
docker compose run --rm medusa node_modules/.bin/medusa db:migrate
docker compose up -d
rm -f backups/db/db-<stamp>.dump   # when it was decrypted above: do not leave a plain copy behind
```

Uploads: restore files from a Storage Box snapshot (Hetzner Console > Storage Box > Snapshots, or copy from the read-only `.zfs/snapshot/` directory over SFTP).

## Setup scripts

Safe in production and safe to re-run: these scripts only fill in what is missing, and keep everything edited in the admin. They are not all useful there, though: some add sample content. Run them one at a time (each starts a second Medusa process), like this:

```bash
docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-returns.js
```

| Script | Adds | In a real shop |
| --- | --- | --- |
| `seed-catalog.js` | The languages en-US and lt-LT, a Europe region with taxes, warehouse and shipping, **sample categories, products and a sale**, and Lithuanian text and handles for them | First set up of a new shop; delete the sample products afterwards. On a shop with its own catalog, skip it: it adds the samples next to your products |
| `seed-returns.js` | Return reasons and a free return shipping option, with Lithuanian text; also a missing stock location on open returns | Yes, after shipping is set up |
| `seed-gift-cards.js` | Email delivery and 0% tax for gift cards, with Lithuanian text; sets both on every gift card product | Yes, and again after adding gift card products |
| `seed-home-content.js` | **Sample** homepage banners and SEO text, in both languages | Only to start from |
| `seed-blog.js` | **Sample** blog categories and posts, in both languages | Only to start from |
| `translate-existing-catalog.js` | Lithuanian text and handles for a fixed list of older demo products, the gift card and "Free shipping"; skips what does not exist | Only if the shop has those products |

`seed-dev-users.js` creates test logins and refuses to run in production. Take a backup (`./backup.sh`) before running a script on a shop with orders.

The publishable API key used by the storefront must be linked to the default sales channel (Settings > Publishable API Keys), or products do not show.

### Check the Lithuanian shop

`/lt` needs three things in the database: lt-LT among the store's languages, the translations, and the Lithuanian handles. Without the first, translations cannot be edited in the admin; without a translation or handle, the page falls back to English text or the English handle.

```bash
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
select locale_code as store_language from store_locale where deleted_at is null;
select reference, count(*) from translation where locale_code = 'lt-LT' and deleted_at is null group by 1 order by 1;
-- Published products and active categories still without a Lithuanian name or handle:
select p.kind, p.handle, t.id is null as no_translation, h.id is null as no_handle
from (
  select 'product' as kind, id, handle from product where deleted_at is null and status = 'published'
  union all
  select 'product_category', id, handle from product_category where deleted_at is null and is_active
) p
left join translation t on t.reference_id = p.id and t.locale_code = 'lt-LT' and t.deleted_at is null
left join localized_handle h on h.entity_id = p.id and h.locale_code = 'lt-LT' and h.deleted_at is null
where t.id is null or h.id is null
order by 1, 2;
SQL
```

The last query should return no rows. Fix what it lists in the admin: **Settings > Store > Locales** for the languages, **Settings > Translations** for text, and **Localized handles** on the product's or category's page.

## Cloudflare

Caddy gets its own Let's Encrypt certificates, so the Cloudflare proxy is optional for the shop and API domains. The `www` redirect is not: it is done by a Cloudflare redirect rule (step 5), and without one `www` does not work. To use the proxy:

1. Deploy once with the shop and API records on **DNS only**, and check that both load over HTTPS.
2. SSL/TLS: set the encryption mode to **Full (strict)**. Flexible causes a redirect loop; Full does not check the server's certificate.
3. Leave **Always Use HTTPS** off: Caddy already redirects, and certificate renewals reach Caddy over plain HTTP through Cloudflare.
4. Switch the shop and API records to **Proxied**.
5. Rules > Redirect Rules: add a rule for `(http.host eq "www.example.com")` that redirects with 301 to the dynamic target `concat("https://example.com", http.request.uri.path)`, preserving the query string. Caddy has no `www` site, so without this rule `www` returns 525.
6. SSL/TLS > Edge Certificates > HTTP Strict Transport Security: when enabled, Cloudflare replaces the Caddyfile's HSTS header, so set it to the same policy (max-age 12 months, include subdomains, preload). A max-age of 0 turns HSTS off.

The Caddyfile trusts `CF-Connecting-IP` only from [Cloudflare's IP ranges](https://www.cloudflare.com/ips/) and passes the visitor's IP on to the apps (Turnstile checks, logs). Update the list there if Cloudflare changes its ranges.

Medusa limits login attempts on the admin itself (20 per address and 100 per email in 15 minutes, `apps/backend/src/lib/emailpass-guard.ts`). Further hardening, recommended:

- **Accept web traffic only from Cloudflare**: in the Hetzner Cloud Firewall, limit TCP 80 and 443 and UDP 443 to Cloudflare's ranges (keep 22 open, ideally to your own IP). Then nobody can bypass Cloudflare by calling the server's IP. Every domain must stay proxied, or its certificate cannot renew.
- **Limit the admin to your IP**: Security > WAF > Custom rules, action Block, expression `(http.host eq "api.example.com" and (starts_with(http.request.uri.path, "/app") or starts_with(http.request.uri.path, "/admin") or starts_with(http.request.uri.path, "/auth/user")) and not ip.src in {203.0.113.10})`. Only effective together with the firewall rule above. For a changing home IP, Cloudflare Zero Trust Access (free for up to 50 users, sign-in by email code) on the same paths works better.

## Everyday commands

Run these from `/opt/ecommerce`:

| Task | Command |
| --- | --- |
| Status | `docker compose ps` |
| Logs | `docker compose logs -f medusa` (or `storefront`, `caddy`) |
| Roll back | to the release before: set `IMAGE_TAG` in `.env` to its commit SHA (`docker image ls` shows it), copy `previous/*` here, then `docker compose up -d` and `docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile`. To an older one: its images are no longer on the server, so run the Deploy workflow from its tag |
| Restart one service | `docker compose restart storefront` |
| Database shell | `docker compose exec postgres psql -U medusa medusa` |

Logs are capped at 50 MB per container.
