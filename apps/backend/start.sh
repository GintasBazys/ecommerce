#!/bin/sh

set -e

if [ ! -f ".medusa/server/public/admin/index.html" ]; then
  echo "Admin build missing. Running pnpm build..."
  pnpm build
fi

if [ ! -f "public/admin/index.html" ] && [ -f ".medusa/server/public/admin/index.html" ]; then
  echo "Copying admin build into public/admin..."
  mkdir -p public
  cp -R .medusa/server/public/. public/
fi

if [ "$#" -gt 0 ]; then
  exec "$@"
fi

echo "Starting Medusa server..."
exec pnpm start
