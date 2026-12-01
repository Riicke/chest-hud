@echo off
rem Inicia o Chest HUD (servidor local) e abre a interface no navegador.
cd /d "%~dp0"
start "" pythonw "%~dp0server.py"
