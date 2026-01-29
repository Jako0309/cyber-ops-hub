# 部署到腾讯云 Lighthouse（134.175.18.6）

## 方式一：本机一键部署（推荐）

在你自己的电脑上（项目目录 `D:\cyber-ops-hub`）打开 PowerShell，执行：

```powershell
cd D:\cyber-ops-hub
.\scripts\deploy-to-lighthouse.ps1
```

脚本会：打包项目（排除 node_modules、.next、.git）→ 上传到 134.175.18.6 → 在服务器上解压并执行 `deploy-lighthouse.sh`（生成 .env、启动 Docker）。

**前提**：
- 本机已安装 **OpenSSH**（Windows 10/11 一般自带），能执行 `ssh`、`scp`
- 能 SSH 登录到服务器：`ssh root@134.175.18.6`（密码或已配置密钥）
- 腾讯云控制台已为该实例放行 **22**（SSH）、**80**（HTTP）端口

部署完成后在浏览器访问：**http://134.175.18.6**

---

## 方式二：在服务器上手动部署

### 一、前置条件

- 已购买 Lighthouse 轻量应用服务器，公网 IP：**134.175.18.6**
- 能通过 SSH 登录（默认用户一般为 `ubuntu` 或 `root`）
- 服务器需安装 **Docker** 和 **Docker Compose**

### 二、在 Lighthouse 上安装 Docker（若未安装）

SSH 登录后执行：

```bash
# Ubuntu/Debian 示例
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"
# 重新登录后再执行 docker 命令，或当前会话：
sudo docker compose version
```

若使用 `root` 登录，可直接 `docker compose version`。

### 三、上传项目到服务器

任选一种方式。

### 方式 A：本机用 Git 克隆（服务器已装 git）

```bash
ssh ubuntu@134.175.18.6
cd ~
git clone <你的仓库地址> cyber-ops-hub
cd cyber-ops-hub
```

### 方式 B：本机用 SCP 打包上传

在**本机**（项目目录 `D:\cyber-ops-hub`）执行：

```powershell
# 排除 node_modules、.next、.git 后打包
tar --exclude=node_modules --exclude=.next --exclude=.git -cvf cyber-ops-hub.tar .
scp cyber-ops-hub.tar ubuntu@134.175.18.6:~/
```

在**服务器**上：

```bash
mkdir -p ~/cyber-ops-hub && cd ~/cyber-ops-hub
tar -xvf ~/cyber-ops-hub.tar
```

### 方式 C：在服务器上直接拉取你的 Git 仓库

```bash
ssh ubuntu@134.175.18.6
git clone https://github.com/<你的用户名>/<仓库名>.git cyber-ops-hub
cd cyber-ops-hub
```

### 四、在服务器上一键部署

SSH 进入项目目录后执行：

```bash
cd ~/cyber-ops-hub   # 或你实际的项目路径

# 赋予执行权限
chmod +x scripts/*.sh

# 一键初始化并启动（SERVER_IP 已设为 134.175.18.6）
SERVER_IP=134.175.18.6 sh scripts/deploy-lighthouse.sh
```

或分步执行：

```bash
cd ~/cyber-ops-hub
export SERVER_IP=134.175.18.6
sh scripts/init.sh
docker compose up -d --build
```

### 五、放行防火墙端口

在 **腾讯云控制台** 中为该 Lighthouse 实例放行：

- **80**（HTTP）
- **443**（HTTPS，若后续启用）

路径大致：轻量应用服务器 → 选择实例 → 防火墙 → 添加规则：TCP 80、443。

### 六、验证

- 浏览器访问：**http://134.175.18.6**
- 健康检查：`curl http://134.175.18.6/healthz`  
  应返回 HTTP 200，且 JSON 中 `postgres.ok=true`、`redis.ok=true`。

### 七、后续更新代码后重新部署

```bash
cd ~/cyber-ops-hub
git pull   # 若用 Git
SERVER_IP=134.175.18.6 sh scripts/deploy-lighthouse.sh
# 或仅重建并重启：
docker compose up -d --build
```

### 八、常用命令（在服务器上）

```bash
cd ~/cyber-ops-hub
docker compose ps
docker compose logs -f
docker compose down
```

---

**说明**：`SERVER_IP=134.175.18.6` 会写入 `.env`，供应用内需要时使用；Caddy 监听 `:80`，对外通过 **http://134.175.18.6** 即可访问。
