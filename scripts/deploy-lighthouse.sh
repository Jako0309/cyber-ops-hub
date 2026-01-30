#!/bin/sh
# 在 Lighthouse 服务器上运行：一键初始化并启动（SERVER_IP 已设为 134.175.18.6）
set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$ROOT_DIR"

export SERVER_IP="${SERVER_IP:-134.175.18.6}"
echo "[deploy] SERVER_IP=$SERVER_IP"

# 停止并清理旧的容器
echo "[deploy] 停止并清理旧容器..."
docker compose down 2>/dev/null || true

# 清理无用镜像（仅 SIEM 单服务：app + caddy）
echo "[deploy] 清理旧镜像..."
docker rmi cyber-ops-hub-app 2>/dev/null || true
docker system prune -f 2>/dev/null || true

# 检查并更新 .env 文件（SIEM 单服务可不含 DATABASE_URL/REDIS_URL）
if [ ! -f .env ]; then
  echo "[deploy] 首次部署：生成 .env ..."
  sh scripts/init.sh
else
  echo "[deploy] 更新现有 .env 文件中的 SERVER_IP..."
  sed -i 's/^SERVER_IP=.*/SERVER_IP='"$SERVER_IP"'/' .env 2>/dev/null || true
  sed -i 's/\r$//' .env 2>/dev/null || true
  echo "[deploy] .env 已更新"
fi

echo "[deploy] 启动服务（app + caddy）..."
docker compose up -d --build

echo "[deploy] 等待服务启动..."
sleep 15

echo "[deploy] 检查服务状态..."
docker compose ps

echo "[deploy] 完成。访问: http://$SERVER_IP"
echo "验证: curl -s -o /dev/null -w '%{http_code}' http://$SERVER_IP  (应为 200)"
echo "查看日志: docker compose logs -f"
