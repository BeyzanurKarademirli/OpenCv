@echo off
chcp 65001 >nul
cd /d "%~dp0"
where ollama >nul 2>nul || (
  echo Ollama bulunamadi. Once https://ollama.com adresinden indirip kurun.
  pause
  exit /b 1
)
python yerel_asistan.py %*
if errorlevel 1 pause
