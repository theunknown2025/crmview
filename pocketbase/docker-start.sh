#!/bin/sh
set -eu

mkdir -p /pb/pb_data

exec /pb/pocketbase serve \
  --http="0.0.0.0:${PORT:-10000}" \
  --dir=/pb/pb_data \
  --hooksDir=/pb/pb_hooks \
  --migrationsDir=/pb/pb_migrations
