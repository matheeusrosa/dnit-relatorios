@echo off
chcp 65001 >nul
title SGM-DNIT v2.0 (Hibrido React + FastAPI) | Contrato 393/2022 - UL Altamira
cd /d "%~dp0sistema"
echo ========================================================================
echo   SGM-DNIT v2.0 - Arquitetura Hibrida (React + Tailwind + FastAPI)
echo   Contrato 393/2022 - Lote 02 | BR-230/PA | Unidade Local de Altamira
echo ========================================================================
echo.
echo Iniciando servidor em http://127.0.0.1:8050 ...
echo Documentacao da API (Swagger): http://127.0.0.1:8050/docs
echo (Mantenha esta janela aberta enquanto estiver usando o sistema)
echo.
start "" http://127.0.0.1:8050
python api.py
pause
