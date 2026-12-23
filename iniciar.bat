@echo off
setlocal
cd /d "%~dp0"
call npm start
set "COFFEE_EXIT=%errorlevel%"
if not "%COFFEE_EXIT%"=="0" (
  echo.
  echo Coffee TH no pudo iniciar. Revisa el diagnostico anterior.
  pause
)
exit /b %COFFEE_EXIT%
