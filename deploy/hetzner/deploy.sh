#!/bin/sh
# Deploys one image tag (a commit SHA built by .github/workflows/deploy.yml):
# pull the images, run database migrations, restart, and wait until everything is healthy and the
# storefront can reach Medusa.
# If the new release does not become healthy, the previous tag is started again.
#
# Usage: ./deploy.sh <image-tag>
# A GitHub token for ghcr.io may be piped in, with GHCR_USER set, for private images:
#   echo "$TOKEN" | GHCR_USER=<github-user> ./deploy.sh <image-tag>
set -eu
cd "$(dirname "$0")"

tag="${1:?usage: deploy.sh <image-tag>}"
previous_tag="$(sed -n 's/^IMAGE_TAG=//p' .env)"

# Without it Medusa refuses Stripe's webhooks: a payment whose browser never came back would have no order.
if ! grep -Eq '^STRIPE_WEBHOOK_SECRET=.+' backend.env; then
    echo "STRIPE_WEBHOOK_SECRET is not set in backend.env; see \"Stripe webhook\" in deploy/hetzner/README.md" >&2
    exit 1
fi

if [ -n "${GHCR_USER:-}" ]; then
    docker login ghcr.io -u "$GHCR_USER" --password-stdin
    trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT
fi

# A shell variable overrides .env, so this run uses the new tag; .env is updated only on success.
export IMAGE_TAG="$tag"

echo "Pulling $tag"
docker compose pull medusa storefront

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

echo "Starting $tag"
if ! { docker compose up -d --remove-orphans --wait --wait-timeout 300 && storefront_ready; }; then
    echo "Release $tag did not become healthy; recent logs:" >&2
    docker compose logs --tail 100 medusa storefront >&2 || true
    if [ -n "$previous_tag" ] && [ "$previous_tag" != "$tag" ]; then
        echo "Rolling back to $previous_tag" >&2
        IMAGE_TAG="$previous_tag" docker compose up -d --remove-orphans
    fi
    exit 1
fi

# The Caddyfile is a mounted file, so changes to it need a reload rather than a restart.
docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile

sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$tag/" .env
docker image prune -f >/dev/null
echo "Deployed $tag"
