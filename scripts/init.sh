#!/bin/sh
set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"
DATA_ROOT="/data/cyber-ops-hub"

die() {
  echo "[init] ERROR: $*" >&2
  exit 1
}

have_cmd() {
  command -v "$1" >/dev/null 2>&1
}

gen_secret() {
  if have_cmd openssl; then
    # 48 bytes -> ~64 chars base64
    openssl rand -base64 48 | tr -d '\n'
    return 0
  fi

  if [ -r /dev/urandom ]; then
    # Alnum-only to keep it shell/.env friendly
    LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 64
    return 0
  fi

  die "无法生成随机数：缺少 openssl 且 /dev/urandom 不可用"
}

gen_password() {
  if [ -r /dev/urandom ]; then
    LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 32
    return 0
  fi

  die "无法生成密码：/dev/urandom 不可用"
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

JWT_SECRET="$(gen_secret)"
JWT_REFRESH_SECRET="$(gen_secret)"
POSTGRES_PASSWORD="$(gen_password)"

echo "[init] mkdir: $DATA_ROOT/{postgres,redis,backup}"
mkdir -p "$DATA_ROOT/postgres" "$DATA_ROOT/redis" "$DATA_ROOT/backup"

# Bind mount 到容器时，避免 UID/GID 不匹配导致无法写入（本地环境优先保证可用）
chmod 777 "$DATA_ROOT/postgres" "$DATA_ROOT/redis" "$DATA_ROOT/backup" 2>/dev/null || true

if [ -f "$ENV_FILE" ]; then
  ts="$(date +%Y%m%d-%H%M%S 2>/dev/null || echo now)"
  cp "$ENV_FILE" "$ENV_FILE.bak.$ts"
  echo "[init] backup existing .env -> .env.bak.$ts"
fi

umask 077
cat >"$ENV_FILE" <<EOF
SERVER_IP=$SERVER_IP

JWT_SECRET=$JWT_SECRET
JWT_REFRESH_SECRET=$JWT_REFRESH_SECRET

POSTGRES_USER=cyber_ops_hub
POSTGRES_DB=cyber_ops_hub
POSTGRES_PASSWORD=$POSTGRES_PASSWORD

DATABASE_URL=postgresql://cyber_ops_hub:$POSTGRES_PASSWORD@postgres:5432/cyber_ops_hub
REDIS_URL=redis://redis:6379

NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1
EOF

echo "[init] wrote: $ENV_FILE"

CRON_BEGIN="# cyber-ops-hub backup begin"
CRON_END="# cyber-ops-hub backup end"
CRON_LINE="0 2 * * * /bin/sh \"$ROOT_DIR/scripts/backup.sh\""

if have_cmd crontab; then
  (
    crontab -l 2>/dev/null | sed "/^$CRON_BEGIN\$/,/^$CRON_END\$/d"
    echo "$CRON_BEGIN"
    echo "$CRON_LINE"
    echo "$CRON_END"
  ) | crontab -

  echo "[init] cron installed: 02:00 daily"
else
  echo "[init] WARN: 未检测到 crontab，已跳过自动配置" >&2
  echo "[init] 请手动添加到 cron：$CRON_LINE" >&2
fi

echo "[init] done"

