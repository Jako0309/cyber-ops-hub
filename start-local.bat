@echo off
echo ========================================
echo Cyber Ops Hub 本地启动脚本
echo ========================================
echo.
echo 步骤1：确保 Docker Desktop 正在运行
echo 步骤2：启动容器服务
echo.
pause

echo 正在启动 docker-compose...
docker-compose up -d --build

echo.
echo 如果一切正常，请打开浏览器访问：http://localhost
echo.
echo 要停止服务，请运行：docker-compose down
echo.
pause