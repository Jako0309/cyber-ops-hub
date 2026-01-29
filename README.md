## Cyber Ops Hub（Next.js 14 + App Router + TS）

### Docker 部署与使用

#### 一、首次部署（两步完成）

**1. 生成环境配置 `.env`**

- **Windows（PowerShell）：**
  ```powershell
  .\scripts\init.ps1
  ```
  按提示输入 `SERVER_IP`（直接回车则用 `127.0.0.1`），脚本会生成项目根目录下的 `.env`。

- **Linux / macOS：**
  ```bash
  sh scripts/init.sh
  ```
  会生成 `.env`、创建数据目录并可选配置每日备份 cron。

**2. 启动所有服务**

在项目根目录执行：

```bash
docker compose up -d --build
```

首次会构建镜像（frontend、backend-api），可能需要几分钟。之后启动会更快。

#### 二、访问与验证

| 方式 | 地址 | 说明 |
|------|------|------|
| 浏览器 | **http://localhost** | 通过 Caddy 反向代理（端口 80），访问前端页面 |
| 健康检查 | `curl http://localhost/healthz` | 应返回 HTTP 200，JSON 中 `postgres.ok=true`、`redis.ok=true` |

**服务组成：**

- **Caddy**：对外 80/443，把请求转发到 frontend 和 backend-api
- **frontend**：Next.js 应用（容器内 3000，不直接暴露）
- **backend-api**：Express API（容器内 4000）
- **postgres**：PostgreSQL 16
- **redis**：Redis 7

#### 三、页面没更新时（强制用最新代码）

1. **强制重建前端镜像并重启**（不用缓存，确保用当前代码）：
   ```bash
   docker compose build --no-cache frontend
   docker compose up -d
   ```
2. **浏览器强制刷新**：`Ctrl + Shift + R`（Windows/Linux）或 `Cmd + Shift + R`（Mac），或清除 localhost 的缓存/站点数据后再打开 http://localhost 。

#### 四、常用命令

```bash
# 查看运行状态
docker compose ps

# 查看日志（所有服务）
docker compose logs -f

# 只看前端日志
docker compose logs -f frontend

# 停止
docker compose down

# 停止并删除数据卷（慎用，会清空数据库）
docker compose down -v
```

#### 五、部署到腾讯云 Lighthouse（134.175.18.6）

详见 **[DEPLOY-LIGHTHOUSE.md](./DEPLOY-LIGHTHOUSE.md)**。在服务器上执行：

```bash
cd ~/cyber-ops-hub
SERVER_IP=134.175.18.6 sh scripts/deploy-lighthouse.sh
```

放行 80/443 后访问 **http://134.175.18.6**。

#### 六、仅本地开发、不用 Docker 时

见下方「本地开发与测试」小节；需自建 Postgres/Redis 或使用云服务，并配置 `.env.local` 或 `.env` 中的 `DATABASE_URL`、`REDIS_URL`。

---

### 运行（Docker Compose）— 简要步骤

- **1) 初始化（生成 .env）**  
  Windows: `.\scripts\init.ps1` · Linux/Mac: `sh scripts/init.sh`

- **2) 启动**

```bash
docker compose up -d --build
```

- **3) 验证**

```bash
curl http://localhost/healthz
```

期望返回 **HTTP 200**，并且 JSON 内 `postgres.ok=true`、`redis.ok=true`。

### 备份与恢复

- **手动备份（自定义格式 -Fc，写入 .dump.tmp，校验非空后改名为 .dump；保留 7 天）**

```bash
sh scripts/backup.sh
```

- **恢复（自动建库 + pg_restore --clean --if-exists）**

```bash
sh scripts/restore.sh
```

或指定文件：

```bash
sh scripts/restore.sh /data/cyber-ops-hub/backup/<your>.dump
```

### 本地开发与测试（不依赖 Docker）

- **后端 API（Express，端口 4000）**

```bash
cd server && npm install && node index.js
```

验证：`curl http://localhost:4000/api/stats` 应返回 200 和 JSON。

- **前端（Next.js，端口 3001）**

```bash
npm install && npm run dev
```

验证：`curl http://localhost:3001/healthz`（需配置 `DATABASE_URL`、`REDIS_URL` 或见下）、`curl http://localhost:3001/api/stream`。

- **本地 .env**  
在项目根目录创建 `.env.local` 或 `.env`，至少包含：

```env
DATABASE_URL=postgresql://用户:密码@localhost:5432/cyber_ops_hub
REDIS_URL=redis://localhost:6379
```

前端与迁移脚本会优先读取 `.env.local`，再读 `.env`。

### Docker 构建修复说明（后端无法启动时）

若之前 **后端镜像构建失败** 或 **前端镜像构建失败**，已做如下修复：

1. **Dockerfile.backend**  
   - 在 builder 阶段增加 `COPY index.js ./`，保证镜像内包含入口文件。  
   - 移除了不存在的 `mockData.js` 拷贝（数据已内联在 `server/index.js`）。

2. **Dockerfile.frontend**  
   - builder 阶段改为执行 `npm ci`（不再使用 `npm ci --only=production`），以便安装 devDependencies，保证 `npm run build` 能成功。

3. **docker-compose.yml**  
   - 为 `frontend` 服务增加 `DATABASE_URL`、`REDIS_URL` 环境变量（来自 `.env`），并增加对 `postgres`、`redis` 的 `depends_on`（健康后再启动），使访问 `http://localhost/healthz` 时能正确检测 PG/Redis。

**首次用 Docker 启动前** 请先执行 `sh scripts/init.sh` 生成 `.env`（或手动创建含 `POSTGRES_PASSWORD`、`DATABASE_URL`、`REDIS_URL` 的 `.env`），再执行：

```bash
docker compose up -d --build
```

### 目录说明

- **持久化数据（bind mount）**
  - `/data/cyber-ops-hub/postgres`
  - `/data/cyber-ops-hub/redis`
  - `/data/cyber-ops-hub/backup`

- **对外暴露**
  - 仅 `caddy` 暴露 `80`，其它服务不映射端口。

