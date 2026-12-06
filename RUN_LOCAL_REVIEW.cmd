@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "PYTHONUTF8=1"
set "PYTHONDONTWRITEBYTECODE=1"
if defined VIRTUAL_ENV if exist "%VIRTUAL_ENV%\Scripts\python.exe" (
  "%VIRTUAL_ENV%\Scripts\python.exe" scripts\run_local_review.py %*
  goto done
)
if exist ".venv-local-review\Scripts\python.exe" (
  ".venv-local-review\Scripts\python.exe" scripts\run_local_review.py %*
  goto done
)
py -3.12 -c "import sys" >nul 2>&1
if not errorlevel 1 (
  py -3.12 scripts\run_local_review.py %*
  goto done
)
where python.exe >nul 2>&1
if errorlevel 1 (
  echo Se requiere Python 3.12. Consulte docs\LOCAL_REVIEW.md.
  popd
  exit /b 1
)
python.exe scripts\run_local_review.py %*

:done
set "REVIEW_EXIT=%ERRORLEVEL%"
popd
exit /b %REVIEW_EXIT%
