@echo off
rem PRETTY_RUN_BEGIN
if not defined PRETTY_MODE set "PRETTY_MODE=build"
set "PRETTY_PY=python"
where py >nul 2>&1 && set "PRETTY_PY=py -3"
if not defined PRETTY_RUN if exist "%~dp0tools\pretty_run.py" (
    set "PRETTY_RUN=1"
    set "NOPAUSE=1"
    %PRETTY_PY% "%~dp0tools\pretty_run.py" --wrap --mode %PRETTY_MODE% -- cmd /d /c "%~f0" %*
    rem 9009: python is not there; the script then runs by itself and waits before it closes
    rem the code of the panel is read outside the block: a bare `exit /b` in here makes `cmd /c` end with 0
    if not errorlevel 9009 goto :panel_done
    set "NOPAUSE="
)
rem PRETTY_RUN_END
rem EH3D-STUDIO: installs what it needs (npm ci) the first time and builds the pages into build\web\ (dist\ holds the releases and is never touched).
setlocal
cd /d "%~dp0"
rem an error left by a command above must not be read as a failed install
ver >nul
if not exist node_modules call npm ci
if errorlevel 1 goto :end
call npm run build
:end
set "RESULT=%ERRORLEVEL%"
if not defined NOPAUSE pause
exit /b %RESULT%
:panel_done
exit /b %ERRORLEVEL%
