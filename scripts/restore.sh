#!/bin/sh
set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
BACKUP_DIR="/data/cyber-ops-hub/backup"

die() {
  echo "[restore] ERROR: $*" >&2
  exit 1
}

dc() {
  if command -v docker-compose >/dev/null 2>&1; then
    docker-compose "$@"
  else
    docker compose "$@"
  fi
}

cd "$ROOT_DIR"

if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$ROOT_DIR/.env"
  set +a
fi

: "${POSTGRES_USER:=cyber_ops_hub}"
: "${POSTGRES_DB:=cyber_ops_hub}"

arg="${1:-}"
if [ -n "$arg" ]; then
  if [ -f "$arg" ]; then
    DUMP_PATH="$arg"
  elif [ -f "$BACKUP_DIR/$arg" ]; then
    DUMP_PATH="$BACKUP_DIR/$arg"
  else
    die "找不到 dump：$arg"
  fi
else
  DUMP_PATH="$(ls -1t "$BACKUP_DIR"/*.dump 2>/dev/null | head -n 1 || true)"
  if [ -z "$DUMP_PATH" ]; then
    die "未找到任何 dump：$BACKUP_DIR/*.dump"
  fi
fi

case "$DUMP_PATH" in
  "$BACKUP_DIR"/*) ;;
  *) die "dump 必须位于 $BACKUP_DIR（因为该目录会 bind mount 到容器同路径）" ;;
esac

if [ ! -s "$DUMP_PATH" ]; then
  die "dump 为空：$DUMP_PATH"
fi

base="$(basename "$DUMP_PATH")"

echo "[restore] from: $DUMP_PATH"
echo "[restore] db: $POSTGRES_DB (user: $POSTGRES_USER)"

# 自动建库（已存在则忽略错误）
dc exec -T postgres sh -c "createdb -U \"$POSTGRES_USER\" \"$POSTGRES_DB\" 2>/dev/null || true"

dc exec -T postgres sh -c "pg_restore -U \"$POSTGRES_USER\" -d \"$POSTGRES_DB\" --clean --if-exists \"/data/cyber-ops-hub/backup/$base\""

echo "[restore] ok"

