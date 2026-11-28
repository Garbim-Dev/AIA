@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title AIA MSEP - Inicializador

set "ROOT_DIR=%~dp0"

echo ============================================================
echo   AIA - MSEP ^| Inicializando Backend + Frontend
echo ============================================================
echo.

echo [1/4] Liberando portas 3000 (Backend) e 5173 (Frontend)...
powershell -NoProfile -Command "foreach ($p in @(3000,5173)) { $conns = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; foreach ($c in $conns) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue } }" >nul 2>&1
timeout /t 1 /nobreak >nul
echo       Portas liberadas.

echo [2/4] Detectando IP da rede local...
set "LOCAL_IP="
for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "$ips = @(Get-NetIPAddress -AddressFamily IPv4); foreach ($a in $ips) { if ($a.IPAddress -ne '127.0.0.1' -and $a.IPAddress -notlike '169.254.*' -and $a.PrefixOrigin -ne 'WellKnown' -and $a.InterfaceAlias -notlike '*vEthernet*' -and $a.InterfaceAlias -notlike '*WSL*' -and $a.InterfaceAlias -notlike '*Docker*' -and $a.InterfaceAlias -notlike '*Virtual*' -and $a.InterfaceAlias -notlike '*VMware*') { $a.IPAddress; break } }"`) do (
    set "LOCAL_IP=%%i"
)
if not defined LOCAL_IP set "LOCAL_IP=127.0.0.1"
echo       IP detectado: %LOCAL_IP%

echo [3/4] Iniciando Backend NestJS (porta 3000)...
if not exist "%ROOT_DIR%Backend\package.json" (
    echo [ERRO] Pasta "%ROOT_DIR%Backend" nao encontrada.
    pause
    exit /b 1
)
start "AIA - Backend (3000)" /D "%ROOT_DIR%Backend" cmd /k "npm run start:dev"

echo [4/4] Iniciando Frontend React + Vite (porta 5173)...
if not exist "%ROOT_DIR%Frontend\package.json" (
    echo [ERRO] Pasta "%ROOT_DIR%Frontend" nao encontrada.
    pause
    exit /b 1
)
start "AIA - Frontend (5173)" /D "%ROOT_DIR%Frontend" cmd /k "npm run dev -- --host"

echo.
echo ============================================================
echo   SISTEMA NO AR!
echo ------------------------------------------------------------
echo   Acesso Local      : http://localhost:5173
echo   Acesso Rede Local : http://%LOCAL_IP%:5173
echo   API Backend       : http://localhost:3000/api
echo ============================================================
echo.
echo Aguardando 5 segundos para abrir o navegador...
timeout /t 5 /nobreak >nul
start "" "http://localhost:5173"

endlocal