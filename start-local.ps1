Write-Host "========================================" -ForegroundColor Green
Write-Host "Cyber Ops Hub 本地启动脚本" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "步骤1：确保 Docker Desktop 正在运行" -ForegroundColor Yellow
Write-Host "步骤2：启动容器服务" -ForegroundColor Yellow
Write-Host ""
Write-Host "按任意键继续..." -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

Write-Host "正在启动 docker-compose..." -ForegroundColor Cyan
docker-compose up -d --build

Write-Host ""
Write-Host "如果一切正常，请打开浏览器访问：http://localhost" -ForegroundColor Green
Write-Host ""
Write-Host "要停止服务，请运行：docker-compose down" -ForegroundColor Yellow
Write-Host ""
Write-Host "按任意键退出..." -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")