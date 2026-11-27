@echo off
chcp 65001 >nul
title Elaborador de Relatorios RT (Dihego) | DNIT Altamira
cd /d "%~dp0elaborador-relatorios"
echo ====================================================================
echo   Elaborador de Relatorios RT - DNIT/PA UL Altamira
echo   Servidor local separado em http://127.0.0.1:8051
echo ====================================================================
echo.
echo Iniciando servidor em http://127.0.0.1:8051 ...
echo (Mantenha esta janela aberta enquanto estiver usando o Elaborador RT)
echo.
start "" http://127.0.0.1:8051
python server_local.py
pause
