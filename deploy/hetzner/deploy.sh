#!/usr/bin/env bash
# Deploys one image tag (a commit SHA built by .github/workflows/deploy.yml):
# check the configuration, pull the images, dump the database, run migrations, restart, and wait until everything is
# healthy and the storefront can reach Medusa.
# If any of it fails, the running release gets its own docker-compose.yml and Caddyfile back, and is started again if
# the new one had begun to replace it. The database keeps its new migrations; the dump from before them is in pre-deploy/
# (README, "When a deploy fails").
#
# The release's docker-compose.yml and Caddyfile are taken from next/, where the workflow puts them, so that those of
# the running release stay in place until then. Without that folder, the ones already here are used.
#
# Usage: ./deploy.sh <image-tag>
# A GitHub token for ghcr.io may be piped in, with GHCR_USER set, for private images:
#   echo "$TOKEN" | GHCR_USER=<github-user> ./deploy.sh <image-tag>
set -eu
cd "$(dirname "$0")"

exec 9> deploy.lock
if ! flock -n 9; then
    echo "Another deploy is still running; see deploy.log on the server" >&2
    exit 1
fi

# A dropped SSH connection must not stop a deploy halfway: tee goes on writing deploy.log when nobody is reading, so
# the script still runs to its end, or rolls back.
exec > >(tee -p deploy.log) 2>&1

tag="${1:?usage: deploy.sh <image-tag>}"
previous_tag="$(sed -n 's/^IMAGE_TAG=//p' .env)"
kept_dumps=3
deployed=
replacing=

# Without it Medusa refuses Stripe's webhooks: a payment whose browser never came back would have no order.
if ! grep -Eq '^STRIPE_WEBHOOK_SECRET=.+' backend.env; then
    echo "STRIPE_WEBHOOK_SECRET is not set in backend.env; see \"Stripe webhook\" in deploy/hetzner/README.md" >&2
    exit 1
fi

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

# Puts the running release's files back, and starts it again if the new one had begun to replace it. The files are
# copied, not moved: Caddy's container has the Caddyfile itself mounted.
roll_back() {
    for file in running/*; do
        [ ! -e "$file" ] || cp "$file" .
    done
    if [ -z "$replacing" ] || [ ! -e running/docker-compose.yml ] || [ -z "$previous_tag" ] || [ "$previous_tag" = "$tag" ]; then
        return 0
    fi

    echo "Rolling back to $previous_tag" >&2
    export IMAGE_TAG="$previous_tag"
    if start; then
        echo "$previous_tag is running, on the migrated database" >&2
    else
        echo "$previous_tag did not become healthy either: the shop may be down" >&2
    fi
}

finish() {
    [ -n "$deployed" ] || roll_back
    rm -rf running
    [ -z "${GHCR_USER:-}" ] || docker logout ghcr.io >/dev/null 2>&1 || true
}
trap finish EXIT
trap 'exit 1' HUP INT TERM

if [ -n "${GHCR_USER:-}" ]; then
    docker login ghcr.io -u "$GHCR_USER" --password-stdin
fi

# The running release's files, to go back to. They become previous/ once the new release has replaced it.
rm -rf running
mkdir running
for file in docker-compose.yml Caddyfile; do
    [ ! -e "$file" ] || cp "$file" running/
done
if [ -d next ]; then
    cp next/* .
    rm -r next
fi

# A shell variable overrides .env, so this run uses the new tag; .env is updated only on success.
export IMAGE_TAG="$tag"

echo "Checking the Caddyfile"
docker compose run --rm --no-deps -T caddy caddy validate --config /etc/caddy/Caddyfile

echo "Pulling $tag"
docker compose pull medusa storefront

# Dumped from the container that is running: nothing is started from the new docker-compose.yml until the dump exists.
# The first deploy has no database yet.
postgres="$(docker compose ps -aq postgres)"
if [ -n "$postgres" ]; then
    echo "Dumping the database"
    ./dump-db.sh pre-deploy
    ls -t pre-deploy/db-* | tail -n +"$((kept_dumps + 1))" | xargs -r rm --
fi

replacing=1
echo "Running database migrations"
docker compose run --rm medusa node_modules/.bin/medusa db:migrate

echo "Starting $tag"
if ! start; then
    echo "Release $tag did not become healthy; recent logs:" >&2
    docker compose logs --tail 100 medusa storefront >&2 || true
    exit 1
fi

sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$tag/" .env
deployed=1
echo "Deployed $tag"

# Keep what a quick rollback needs, the files and images of the release before this one, and remove older images.
# Deploying the same release again changes nothing about that.
if [ "$previous_tag" != "$tag" ]; then
    rm -rf previous
    mv running previous
    repository="$(sed -n 's/^IMAGE_REPOSITORY=//p' .env)"
    for app in backend storefront; do
        docker image ls --format '{{.Repository}}:{{.Tag}}' "ghcr.io/$repository-$app" |
            grep -vF -e ":$tag" -e ":${previous_tag:-$tag}" | xargs -r docker image rm || true
    done
fi
docker image prune -f >/dev/null || true
