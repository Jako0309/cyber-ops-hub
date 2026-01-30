## SIEM - Security Information and Event Management（MVP）

赛博风格安全信息与事件管理（SIEM）系统 MVP：Dashboard 总览、告警列表与详情、日志浏览、工单/威胁情报占位，适配敏捷运维场景。配色统一为赛博主题（`--siem-primary` / `--priority-*`）。

**功能概览：**

- **Dashboard**：告警与工单统计、优先级分布、风险资产、威胁行为者
- **Alerts**：告警列表、优先级/状态/类型筛选、详情与时间线
- **Logs**：日志流（按级别筛选）
- **Incidents / Threat Intel**：占位页，后续迭代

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
| 验证 | `curl -s -o /dev/null -w '%{http_code}' http://localhost` | 应返回 200 |

**服务组成（SIEM 单服务）：**

- **Caddy**：对外 80/443，把请求转发到 app
- **app**：Next.js SIEM 应用（容器内 3000，含 /api/mock、Dashboard、Alerts、Logs）

#### 三、页面没更新时（强制用最新代码）

1. **强制重建应用镜像并重启**（不用缓存，确保用当前代码）：
   ```bash
   docker compose build --no-cache app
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
curl -s -o /dev/null -w '%{http_code}' http://localhost
```

期望输出 **200**。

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

- **Next.js SIEM（端口 3001）**

```bash
npm install && npm run dev
```

验证：打开 **http://localhost:3001** 或 `curl http://localhost:3001`（SIEM 单服务无需 DATABASE_URL/REDIS_URL）。

### Docker 启动说明

**首次用 Docker 启动前** 可执行 `sh scripts/init.sh` 生成 `.env`（仅需 SERVER_IP，SIEM 单服务无需数据库），再执行：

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

