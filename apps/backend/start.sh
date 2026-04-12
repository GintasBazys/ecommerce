#!/bin/sh

set -e

if [ ! -f ".medusa/server/public/admin/index.html" ]; then
  echo "Admin build missing. Running pnpm build..."
  pnpm build
fi

echo "Starting Medusa server..."
exec pnpm start
