#!/bin/sh
# Deploys one image tag (a commit SHA built by .github/workflows/deploy.yml):
# check the configuration, pull the images, dump the database, run migrations, restart, and wait until everything is
# healthy and the storefront can reach Medusa.
# If any of it fails, the previous release is started again with its own docker-compose.yml and Caddyfile. The database
# keeps its new migrations; the dump from before them is in pre-deploy/ (README, "When a deploy fails").
#
# The release's docker-compose.yml and Caddyfile are taken from next/, where the workflow puts them, so that those of
# the running release stay in place until then. Without that folder, the ones already here are used.
#
# Usage: ./deploy.sh <image-tag>
# A GitHub token for ghcr.io may be piped in, with GHCR_USER set, for private images:
#   echo "$TOKEN" | GHCR_USER=<github-user> ./deploy.sh <image-tag>
set -eu
cd "$(dirname "$0")"

tag="${1:?usage: deploy.sh <image-tag>}"
previous_tag="$(sed -n 's/^IMAGE_TAG=//p' .env)"
kept_dumps=3
deployed=
replaced_config=

# Without it Medusa refuses Stripe's webhooks: a payment whose browser never came back would have no order.
if ! grep -Eq '^STRIPE_WEBHOOK_SECRET=.+' backend.env; then
    echo "STRIPE_WEBHOOK_SECRET is not set in backend.env; see \"Stripe webhook\" in deploy/hetzner/README.md" >&2
    exit 1
fi

# Copied over the files rather than moved: Caddy's container has the Caddyfile itself mounted.
restore_config() {
    if [ -n "$replaced_config" ]; then
        cp previous/* .
    fi
}

finish() {
    [ -n "$deployed" ] || restore_config
    [ -z "${GHCR_USER:-}" ] || docker logout ghcr.io >/dev/null 2>&1 || true
}
trap finish EXIT
trap 'exit 1' HUP INT TERM

if [ -n "${GHCR_USER:-}" ]; then
    docker login ghcr.io -u "$GHCR_USER" --password-stdin
fi

if [ -d next ]; then
    rm -rf previous
    mkdir previous
    for file in docker-compose.yml Caddyfile; do
        if [ -e "$file" ]; then cp "$file" previous/; fi
    done
    if [ -e previous/docker-compose.yml ]; then replaced_config=1; fi
    cp next/* .
    rm -r next
fi

# A shell variable overrides .env, so this run uses the new tag; .env is updated only on success.
export IMAGE_TAG="$tag"

echo "Checking the Caddyfile"
docker compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile

echo "Pulling $tag"
docker compose pull medusa storefront

echo "Dumping the database"
docker compose up -d --wait postgres
./dump-db.sh pre-deploy
ls -t pre-deploy/db-* | tail -n +"$((kept_dumps + 1))" | xargs -r rm --

echo "Running database migrations"
docker compose run --rm medusa node_modules/.bin/medusa db:migrate

# The container health checks look at each app alone; this one goes through the storefront to Medusa.
storefront_ready() {
    for attempt in 1 2 3 4 5; do
        if docker compose exec -T storefront wget -q -O /dev/null http://127.0.0.1:3000/api/health; then
            return 0
        fi
        sleep 3
    done
    echo "The storefront is running but cannot reach Medusa (/api/health)" >&2
    return 1
}

# The Caddyfile is a mounted file, so changes to it need a reload rather than a restart.
start() {
    docker compose up -d --remove-orphans --wait --wait-timeout 300 &&
        storefront_ready &&
        docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile
}

echo "Starting $tag"
if ! start; then
    echo "Release $tag did not become healthy; recent logs:" >&2
    docker compose logs --tail 100 medusa storefront >&2 || true
    if [ -n "$previous_tag" ] && [ "$previous_tag" != "$tag" ]; then
        echo "Rolling back to $previous_tag" >&2
        restore_config
        export IMAGE_TAG="$previous_tag"
        if start; then
            echo "$previous_tag is running again, on the migrated database" >&2
        else
            echo "$previous_tag did not become healthy either: the shop may be down" >&2
        fi
    fi
    exit 1
fi

sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$tag/" .env
deployed=1
echo "Deployed $tag"

# Every release has two images of its own. Keep this one and the one before it, for a quick rollback.
repository="$(sed -n 's/^IMAGE_REPOSITORY=//p' .env)"
for app in backend storefront; do
    docker image ls --format '{{.Repository}}:{{.Tag}}' "ghcr.io/$repository-$app" |
        grep -vF -e ":$tag" -e ":${previous_tag:-$tag}" | xargs -r docker image rm || true
done
docker image prune -f >/dev/null || true
