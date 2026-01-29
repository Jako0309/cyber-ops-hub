## Cyber Ops Hub（Next.js 14 + App Router + TS）

### 运行（Docker Compose）

- **1) 初始化（生成 .env / 创建 /data 目录 / 配置每日 02:00 备份 cron）**

```bash
sh scripts/init.sh
```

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

### 目录说明

- **持久化数据（bind mount）**
  - `/data/cyber-ops-hub/postgres`
  - `/data/cyber-ops-hub/redis`
  - `/data/cyber-ops-hub/backup`

- **对外暴露**
  - 仅 `caddy` 暴露 `80`，其它服务不映射端口。

