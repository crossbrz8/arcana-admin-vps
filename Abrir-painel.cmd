@echo off
cd /d "%~dp0"
powershell -NoProfile -Command "if (Get-NetTCPConnection -State Listen -LocalPort 8791 -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  echo Inicie primeiro o backend local em arcana-admin-integration com wrangler.admin-staging.jsonc.
  pause
  exit /b 1
)
powershell -NoProfile -Command "if (Get-NetTCPConnection -State Listen -LocalPort 3216 -ErrorAction SilentlyContinue) { Start-Process 'http://localhost:3216/admin'; exit 0 } else { exit 1 }"
if %errorlevel%==0 exit /b 0
echo Abra http://localhost:3216/admin quando estiver pronto.
npm.cmd run dev -- --hostname 127.0.0.1 --port 3216
