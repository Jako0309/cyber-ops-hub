#!/bin/sh
# SIEM 单服务部署：生成 .env（仅 SERVER_IP 与 NODE 相关，无 postgres/redis）
set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"

die() {
  echo "[init] ERROR: $*" >&2
  exit 1
}

echo "[init] project: $ROOT_DIR"
if [ -z "${SERVER_IP:-}" ]; then
  printf "[init] 请输入 SERVER_IP（用于写入 .env，例如 134.175.18.6）："
  read -r SERVER_IP
  if [ -z "$SERVER_IP" ]; then
    die "SERVER_IP 不能为空"
  fi
else
  echo "[init] SERVER_IP=$SERVER_IP (from env)"
fi

if [ -f "$ENV_FILE" ]; then
  ts="$(date +%Y%m%d-%H%M%S 2>/dev/null || echo now)"
  cp "$ENV_FILE" "$ENV_FILE.bak.$ts"
  echo "[init] backup existing .env -> .env.bak.$ts"
fi

umask 077
cat >"$ENV_FILE" <<EOF
SERVER_IP=$SERVER_IP

NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1
EOF

echo "[init] wrote: $ENV_FILE (SIEM single-service, no DB/Redis required)"
echo "[init] done"
