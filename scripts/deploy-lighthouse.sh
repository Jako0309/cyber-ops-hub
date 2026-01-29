#!/bin/sh
# 在 Lighthouse 服务器上运行：一键初始化并启动（SERVER_IP 已设为 134.175.18.6）
set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$ROOT_DIR"

export SERVER_IP="${SERVER_IP:-134.175.18.6}"
echo "[deploy] SERVER_IP=$SERVER_IP"

if [ ! -f .env ]; then
  echo "[deploy] 首次部署：生成 .env ..."
  sh scripts/init.sh
else
  echo "[deploy] 已有 .env，跳过 init（若需重新生成请先删 .env 或运行 SERVER_IP=134.175.18.6 sh scripts/init.sh）"
fi

echo "[deploy] 启动服务 ..."
docker compose up -d --build

echo "[deploy] 完成。访问: http://$SERVER_IP"
echo "健康检查: curl http://$SERVER_IP/healthz"
