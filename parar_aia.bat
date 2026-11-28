@echo off
chcp 65001 >nul
title AIA MSEP - Encerrar Servidores

echo Encerrando processos nas portas 3000 e 5173...
powershell -NoProfile -Command "foreach ($p in @(3000,5173)) { $conns = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue; foreach ($c in $conns) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue } }" >nul 2>&1

taskkill /FI "WINDOWTITLE eq AIA - Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq AIA - Frontend*" /T /F >nul 2>&1

echo.
echo Servidores AIA encerrados e portas 3000/5173 liberadas.
timeout /t 2 /nobreak >nul