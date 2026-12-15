@echo off
cd /d "%~dp0"
if not exist .env copy .env.example .env
if not exist .venv\Scripts\python.exe python -m venv .venv
if errorlevel 1 goto fail
if not exist .venv\installed (
 .venv\Scripts\python.exe -m pip install -r backend\requirements.txt || goto fail
 echo ok>.venv\installed
)
if not exist dist\index.html (
 call npm.cmd install || goto fail
 call npm.cmd run build || goto fail
)
echo http://127.0.0.1:8000
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
:fail
pause
