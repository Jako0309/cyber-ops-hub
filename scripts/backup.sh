#!/bin/sh
set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
BACKUP_DIR="/data/cyber-ops-hub/backup"

dc() {
  if command -v docker-compose >/dev/null 2>&1; then
    docker-compose "$@"
  else
    docker compose "$@"
  fi
}

cd "$ROOT_DIR"
mkdir -p "$BACKUP_DIR"

ts="$(date +%Y%m%d-%H%M%S)"
base="cyber-ops-hub-$ts"
tmp="$base.dump.tmp"
final="$base.dump"

echo "[backup] -> $BACKUP_DIR/$final"

dc exec -T postgres sh -c "pg_dump -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -Fc -f \"/data/cyber-ops-hub/backup/$tmp\""

if [ ! -s "$BACKUP_DIR/$tmp" ]; then
  echo "[backup] ERROR: dump 为空或不存在：$BACKUP_DIR/$tmp" >&2
  rm -f "$BACKUP_DIR/$tmp" 2>/dev/null || true
  exit 1
fi

mv "$BACKUP_DIR/$tmp" "$BACKUP_DIR/$final"
echo "[backup] ok: $BACKUP_DIR/$final"

echo "[backup] retention: keep 7 days"
find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.dump' -mtime +7 -print -delete 2>/dev/null || true
find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.dump.tmp' -mtime +7 -print -delete 2>/dev/null || true

