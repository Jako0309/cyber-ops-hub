# Windows: 生成 .env 供 docker-compose 使用（无需 sh）
$ErrorActionPreference = "Stop"
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$EnvFile = Join-Path $RootDir ".env"

function New-RandomBase64 {
    param([int]$Bytes = 32)
    $buf = New-Object byte[] $Bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($buf)
    [Convert]::ToBase64String($buf) -replace '\s', ''
}

function New-RandomPassword {
    param([int]$Length = 32)
    $chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    -join ((1..$Length) | ForEach-Object { $chars[(Get-Random -Maximum $chars.Length)] })
}

Write-Host ('[init] project: ' + $RootDir) -ForegroundColor Cyan
$ServerIP = Read-Host "SERVER_IP for .env (Enter = 127.0.0.1)"
if ([string]::IsNullOrWhiteSpace($ServerIP)) { $ServerIP = "127.0.0.1" }

$JWT_SECRET = New-RandomBase64 -Bytes 48
$JWT_REFRESH_SECRET = New-RandomBase64 -Bytes 48
$POSTGRES_PASSWORD = New-RandomPassword -Length 32

if (Test-Path $EnvFile) {
    $ts = Get-Date -Format "yyyyMMdd-HHmmss"
    Copy-Item $EnvFile "$EnvFile.bak.$ts"
    Write-Host ('[init] backup existing .env -> .env.bak.' + $ts) -ForegroundColor Yellow
}

$content = @"
SERVER_IP=$ServerIP

JWT_SECRET=$JWT_SECRET
JWT_REFRESH_SECRET=$JWT_REFRESH_SECRET

POSTGRES_USER=cyber_ops_hub
POSTGRES_DB=cyber_ops_hub
POSTGRES_PASSWORD=$POSTGRES_PASSWORD

DATABASE_URL=postgresql://cyber_ops_hub:$POSTGRES_PASSWORD@postgres:5432/cyber_ops_hub
REDIS_URL=redis://redis:6379

NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1
"@
Set-Content -Path $EnvFile -Value $content -Encoding UTF8 -NoNewline
$null = (Get-Item $EnvFile).Attributes -band 'ReadOnly'; try { (Get-Item $EnvFile).Attributes = 'Normal' } catch {}
Write-Host ('[init] wrote: ' + $EnvFile) -ForegroundColor Green
Write-Host "Next: docker compose up -d --build" -ForegroundColor Cyan
