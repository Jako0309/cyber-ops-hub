# 在本地（Windows）运行：打包项目 -> 上传到 Lighthouse -> 在服务器上解压并执行部署
# 用法: 在项目根目录执行 .\scripts\deploy-to-lighthouse.ps1
$ErrorActionPreference = "Stop"

$LIGHTHOUSE_HOST = "134.175.18.6"
$LIGHTHOUSE_USER = "root"
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ArchiveName = "cyber-ops-hub.tar"
$ArchivePath = Join-Path $ProjectRoot $ArchiveName

Set-Location $ProjectRoot

Write-Host "[deploy] 项目目录: $ProjectRoot" -ForegroundColor Cyan
Write-Host "[deploy] 目标: ${LIGHTHOUSE_USER}@${LIGHTHOUSE_HOST}" -ForegroundColor Cyan

# 1. 打包（排除大目录和敏感文件）
if (Test-Path $ArchivePath) { Remove-Item $ArchivePath -Force }
Write-Host "[deploy] 正在打包（排除 node_modules, .next, .git）..." -ForegroundColor Yellow

$Excludes = @("node_modules", ".next", ".git", ".env", ".env.*", $ArchiveName)
$TarArgs = @("-cvf", $ArchivePath)
foreach ($e in $Excludes) { $TarArgs += "--exclude=$e" }
$TarArgs += "."

& tar @TarArgs
if ($LASTEXITCODE -ne 0) {
    Write-Host "[deploy] 打包失败。若本机无 tar，请用 Git 在服务器上 clone 或手动上传 zip 后解压。" -ForegroundColor Red
    exit 1
}

Write-Host "[deploy] 打包完成: $ArchivePath" -ForegroundColor Green

# 2. 上传
Write-Host "[deploy] 正在上传到 ${LIGHTHOUSE_USER}@${LIGHTHOUSE_HOST} ..." -ForegroundColor Yellow
& scp $ArchivePath "${LIGHTHOUSE_USER}@${LIGHTHOUSE_HOST}:~/"
if ($LASTEXITCODE -ne 0) {
    Write-Host "[deploy] 上传失败。请确认: 1) 已配置 SSH 免密或可输入密码 2) 防火墙已放行 22 端口" -ForegroundColor Red
    exit 1
}

# 3. 在服务器上解压并部署
$RemoteCmd = @"
mkdir -p ~/cyber-ops-hub && cd ~ && tar -xf ~/cyber-ops-hub.tar -C ~/cyber-ops-hub && cd ~/cyber-ops-hub && chmod +x scripts/*.sh && SERVER_IP=$LIGHTHOUSE_HOST sh scripts/deploy-lighthouse.sh
"@
Write-Host "[deploy] 在服务器上解压并启动服务..." -ForegroundColor Yellow
& ssh "${LIGHTHOUSE_USER}@${LIGHTHOUSE_HOST}" $RemoteCmd
if ($LASTEXITCODE -ne 0) {
    Write-Host "[deploy] 远程执行失败，请登录服务器手动执行上述命令。" -ForegroundColor Red
    exit 1
}

Remove-Item $ArchivePath -Force -ErrorAction SilentlyContinue
Write-Host "[deploy] 完成。访问: http://${LIGHTHOUSE_HOST}" -ForegroundColor Green
