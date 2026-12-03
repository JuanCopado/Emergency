@echo off
setlocal
call "%~dp0RUN_LOCAL_REVIEW.cmd" --notes-only --score-review --ui-port 5191 --open-browser note %*
set "REVIEW_EXIT=%ERRORLEVEL%"
if not "%REVIEW_EXIT%"=="0" (
  echo Consulte docs\LOCAL_REVIEW.md si necesita preparar la copia de revision.
  pause
)
exit /b %REVIEW_EXIT%
