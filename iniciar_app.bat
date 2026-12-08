@echo off
title Climapress - Seleção de Equipamentos
echo Instalando/atualizando dependencias (rapido se ja estiverem instaladas)...
call npm install
echo Iniciando o aplicativo de Selecao de Equipamentos e Folha de Dados...
start http://localhost:5173
npm run dev
pause
