@echo off
echo ======================================
echo Cyber Ops Hub Deploy to Lighthouse
echo ======================================
echo.

cd /d d:\cyber-ops-hub

echo [1/4] Creating package...
tar -cf cyber-ops-hub.tar --exclude=node_modules --exclude=.next --exclude=.git --exclude=.env --exclude=*.tar --exclude=cyber-ops-hub-latest.tar.gz --exclude=cyber-ops-hub-new.tar.gz --exclude=backups .
echo Package created.

echo.
echo [2/4] Uploading to server (134.175.18.6)...
scp cyber-ops-hub.tar root@134.175.18.6:~/
echo Upload complete.

echo.
echo [3/4] Deploying on server...
ssh root@134.175.18.6 "mkdir -p ~/cyber-ops-hub && cd ~ && tar -xf ~/cyber-ops-hub.tar -C ~/cyber-ops-hub && cd ~/cyber-ops-hub && chmod +x scripts/*.sh && SERVER_IP=134.175.18.6 sh scripts/deploy-lighthouse.sh"

echo.
echo [4/4] Cleaning up...
del cyber-ops-hub.tar
ssh root@134.175.18.6 "rm -f ~/cyber-ops-hub.tar"

echo.
echo ======================================
echo Deploy Complete!
echo ======================================
echo Access: http://134.175.18.6
echo.
pause
