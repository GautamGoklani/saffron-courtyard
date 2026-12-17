@echo off
setlocal
cd /d "%~dp0"
set "PATH=%CD%\.cache\tools\node_modules\node-win-x64\bin;%PATH%"
if not exist ".local\pgdata\PG_VERSION" (
  echo No local cluster configured. See README.md for Docker setup.
  exit /b 1
)
node --env-file=.env scripts/windows-local.mjs
