#!/bin/sh
set -eu

: "${PORT:=3000}"
: "${HOSTNAME:=0.0.0.0}"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "[start] ERROR: DATABASE_URL is missing" >&2
  exit 1
fi

if [ -z "${REDIS_URL:-}" ]; then
  echo "[start] ERROR: REDIS_URL is missing" >&2
  exit 1
fi

echo "[start] migrate..."
node scripts/migrate.js

echo "[start] server..."
exec node server.js

