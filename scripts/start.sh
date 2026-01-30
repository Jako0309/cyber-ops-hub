#!/bin/sh
# SIEM 单服务：可选 migrate（有 DATABASE_URL 时），然后启动 Next.js 自定义 server
PORT=${PORT:-3000}
HOSTNAME=${HOSTNAME:-0.0.0.0}

echo "[start] migrate (skip if no DATABASE_URL)..."
node scripts/migrate.js || true

echo "[start] server..."
exec node scripts/server.js
