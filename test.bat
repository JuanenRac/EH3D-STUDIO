@echo off
rem EH3D-STUDIO test launcher: the tests, shown in a live panel; the version is never changed. GPL-3.0-or-later.
rem PRETTY_RUN_BEGIN
if not defined PRETTY_MODE set "PRETTY_MODE=test"
set "PRETTY_PY=python"
where py >nul 2>&1 && set "PRETTY_PY=py -3"
if not defined PRETTY_RUN if exist "%~dp0tools\pretty_run.py" (
    set "PRETTY_RUN=1"
    set "NOPAUSE=1"
    %PRETTY_PY% "%~dp0tools\pretty_run.py" --wrap --mode %PRETTY_MODE% -- cmd /d /c "%~f0" %*
    rem 9009: python is not there; the script then runs by itself and waits before it closes
    if not errorlevel 9009 exit /b
    set "NOPAUSE="
)
rem PRETTY_RUN_END
cd /d "%~dp0"
if not exist node_modules call npm ci
call npm run typecheck && call npm run lint && call npm test
set "RESULT=%ERRORLEVEL%"
if not defined NOPAUSE pause
exit /b %RESULT%
