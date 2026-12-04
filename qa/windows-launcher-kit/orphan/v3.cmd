@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "KIT_ROOT=%~dp0"
set "KIT_ARGS="
set "KIT_FIND_ONLY="
if /i "%~1"=="--solo-buscar-python" set "KIT_FIND_ONLY=1"
if /i "%~1"=="--check" set "KIT_ARGS=--check"
if not exist "%KIT_ROOT%abrir_emergency.py" goto Incomplete
if not exist "%KIT_ROOT%REVISION.txt" goto Incomplete
set "_PYTHON_HOST_PLATFORM="
set "PYTHONUTF8=1"
if not defined LOCALAPPDATA (
  echo Windows no ha definido LOCALAPPDATA para esta cuenta.
  goto Failed
)
set "REVIEW_ROOT=%LOCALAPPDATA%\Emergency-Evaluaciones"
set "REVIEW_RUNTIME=%REVIEW_ROOT%\Entornos"
set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
set "PY_SELECTOR="

rem En el equipo de Juan, uv ya contiene el runtime oficial de evaluacion.
if defined APPDATA (
  set "CANDIDATE=%APPDATA%\uv\python\cpython-3.12.16-windows-x86_64-none\python.exe"
  call :Probe && goto Run
  for /d %%P in ("%APPDATA%\uv\python\cpython-3.12.*-windows-x86_64-none") do (
    set "CANDIDATE=%%~fP\python.exe"
    call :Probe && goto Run
  )
)
for /d %%P in ("%REVIEW_RUNTIME%\CPython-3.12-x64*") do (
  set "CANDIDATE=%%~fP\python.exe"
  call :Probe && goto Run
)
if defined VIRTUAL_ENV (
  set "CANDIDATE=%VIRTUAL_ENV%\Scripts\python.exe"
  call :Probe && goto Run
)
for %%P in ("%LOCALAPPDATA%\Programs\Python\Python312" "%LOCALAPPDATA%\Programs\Python\Python312-64" "%ProgramFiles%\Python312" "%ProgramW6432%\Python312" "%SystemDrive%\Python312") do (
  set "CANDIDATE=%%~P\python.exe"
  call :Probe && goto Run
)
for %%H in (HKCU HKLM) do for %%V in (64 32) do for %%T in (3.12 3.12-64) do (
  for /f "tokens=2,*" %%A in ('reg.exe query "%%H\Software\Python\PythonCore\%%T\InstallPath" /v ExecutablePath /reg:%%V 2^>nul') do if /i "%%A"=="REG_SZ" (
    set "CANDIDATE=%%B"
    call :Probe && goto Run
  )
  for /f "tokens=2,*" %%A in ('reg.exe query "%%H\Software\Python\PythonCore\%%T\InstallPath" /ve /reg:%%V 2^>nul') do if /i "%%A"=="REG_SZ" (
    set "CANDIDATE=%%B\python.exe"
    call :Probe && goto Run
  )
)
for %%P in ("%LOCALAPPDATA%\Emergency" "%LOCALAPPDATA%\Programs\Emergency" "D:\ChatGPT_Trabajo") do (
  set "PROJECT=%%~P"
  call :ProbeProject && goto Run
)
for /d %%P in ("%REVIEW_ROOT%\e3ea4dc*" "D:\ChatGPT_Trabajo\Emergency*" "D:\ChatGPT_Trabajo\IMPLEMENTACION*") do (
  set "PROJECT=%%~fP"
  call :ProbeProject && goto Run
)
if defined OneDrive for /d %%P in ("%OneDrive%\Documentos\ChatGPT\PROYECTO EMERGENCY\ChatGPT_Trabajo\Emergency*" "%OneDrive%\Documentos\ChatGPT\PROYECTO EMERGENCY\ChatGPT_Trabajo\IMPLEMENTACION*") do (
  set "PROJECT=%%~fP"
  call :ProbeProject && goto Run
)
set "PY_SELECTOR=-3.12-64"
for /f "delims=" %%P in ('where.exe $PATH:py.exe 2^>nul') do (
  set "CANDIDATE=%%P"
  call :Probe && goto Run
)
set "CANDIDATE=%SystemRoot%\py.exe"
call :Probe && goto Run
set "PY_SELECTOR="
for /f "delims=" %%P in ('where.exe $PATH:python.exe 2^>nul') do (
  set "CANDIDATE=%%P"
  call :Probe && goto Run
)
if defined KIT_FIND_ONLY (
  echo No se encontro Python 3.12 x64.
  exit /b 1
)
call :Install
if errorlevel 1 goto Failed

:Run
if defined PY_SELECTOR (
  echo Python 3.12 x64: "%CANDIDATE%" %PY_SELECTOR%
) else (
  echo Python 3.12 x64: "%CANDIDATE%"
)
if defined KIT_FIND_ONLY exit /b 0
"%CANDIDATE%" %PY_SELECTOR% -I -X utf8 "%KIT_ROOT%abrir_emergency.py" %KIT_ARGS%
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" goto Failed
exit /b 0

:ProbeProject
for %%P in ("%PROJECT%\.venv-local-review\Scripts" "%PROJECT%\copia\.venv-local-review\Scripts" "%PROJECT%\.venv\Scripts" "%PROJECT%\Python312" "%PROJECT%\python") do (
  set "CANDIDATE=%%~P\python.exe"
  call :Probe && exit /b 0
)
exit /b 1

:Probe
if /i not "%CANDIDATE:\Microsoft\WindowsApps\=%"=="%CANDIDATE%" exit /b 1
if not exist "%CANDIDATE%" exit /b 1
"%CANDIDATE%" %PY_SELECTOR% -I -c "import sys,sysconfig,venv,ensurepip; sys.exit(0 if sys.version_info[:2] == (3,12) and sysconfig.get_platform() == 'win-amd64' else 1)" >nul 2>&1
exit /b %ERRORLEVEL%

:Install
if not exist "%PS%" (
  echo No se puede verificar la firma del instalador sin Windows PowerShell.
  exit /b 1
)
"%PS%" -NoLogo -NoProfile -NonInteractive -Command "$items = Get-Item -LiteralPath $env:REVIEW_ROOT,$env:REVIEW_RUNTIME -ErrorAction SilentlyContinue; if ($items | Where-Object { $_.Attributes -band 1024 }) { exit 1 }; exit 0"
if errorlevel 1 (
  echo No se puede usar un enlace como carpeta privada de evaluacion.
  exit /b 1
)
set "STAGING=%REVIEW_RUNTIME%\instalacion-%RANDOM%-%RANDOM%-%RANDOM%"
mkdir "%STAGING%" >nul 2>&1
if errorlevel 1 (
  echo No se pudo crear la carpeta de preparacion: "%STAGING%".
  exit /b 1
)
set "INSTALLER_NAME=python-3.12.10-amd64.exe"
set "INSTALLER=%STAGING%\%INSTALLER_NAME%"
set "SHA256=67B5635E80EA51072B87941312D00EC8927C4DB9BA18938F7AD2D27B328B95FB"
if exist "%KIT_ROOT%%INSTALLER_NAME%" copy /b "%KIT_ROOT%%INSTALLER_NAME%" "%INSTALLER%" >nul
call :VerifyInstaller
if not errorlevel 1 goto InstallerReady
if not exist "%SystemRoot%\System32\curl.exe" (
  echo Windows no tiene curl.exe. Descargue Python 3.12 x64 en python.org y vuelva a abrir el kit.
  exit /b 1
)
echo No se encontro Python 3.12 x64. Descargando el instalador oficial de python.org...
"%SystemRoot%\System32\curl.exe" --fail --silent --show-error --proto "=https" --connect-timeout 20 --max-time 120 --output "%INSTALLER%" "https://www.python.org/ftp/python/3.12.10/%INSTALLER_NAME%"
if errorlevel 1 (
  echo No se pudo descargar Python. Revise la conexion o coloque el instalador oficial junto al kit.
  del /q "%INSTALLER%" 2>nul
  exit /b 1
)
call :VerifyInstaller
if errorlevel 1 (
  echo El instalador no coincide con la huella y la firma oficiales de Python Software Foundation.
  del /q "%INSTALLER%" 2>nul
  exit /b 1
)

:InstallerReady
set "TARGET=%REVIEW_RUNTIME%\CPython-3.12-x64-%RANDOM%-%RANDOM%-%RANDOM%"
if exist "%TARGET%" (
  echo Ya existe la carpeta privada propuesta. Abra el kit de nuevo.
  exit /b 1
)
set "LOG=%STAGING%\instalacion.log"
echo Preparando Python 3.12 x64 para esta cuenta. Puede tardar unos minutos.
start "" /wait "%INSTALLER%" /quiet /norestart /log "%LOG%" InstallAllUsers=0 TargetDir="%TARGET%" PrependPath=0 AppendPath=0 Include_launcher=0 InstallLauncherAllUsers=0 Include_test=0 Include_doc=0 Include_tcltk=0 Include_pip=1 AssociateFiles=0 Shortcuts=0
set "INSTALL_STATUS=%ERRORLEVEL%"
del /q "%INSTALLER%" 2>nul
if not "%INSTALL_STATUS%"=="0" if not "%INSTALL_STATUS%"=="3010" (
  echo El instalador de Python termino con codigo %INSTALL_STATUS%. Registro: "%LOG%".
  exit /b 1
)
set "CANDIDATE=%TARGET%\python.exe"
call :Probe
if errorlevel 1 (
  echo Python 3.12 x64 no esta disponible tras la instalacion. Registro: "%LOG%".
  if "%INSTALL_STATUS%"=="3010" echo Reinicie Windows y vuelva a abrir el kit.
  exit /b 1
)
exit /b 0

:VerifyInstaller
if not exist "%INSTALLER%" exit /b 1
"%PS%" -NoLogo -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; if ((Get-FileHash -LiteralPath $env:INSTALLER -Algorithm SHA256).Hash -ne $env:SHA256) { exit 1 }; $signature=Get-AuthenticodeSignature -LiteralPath $env:INSTALLER; if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch '(^|,\s*)CN=Python Software Foundation(,|$)') { exit 1 }; exit 0"
exit /b %ERRORLEVEL%

:Incomplete
echo KIT_INCOMPLETO - Faltan archivos junto a ABRIR_EMERGENCY.cmd.
echo 1. Vuelva al archivo ZIP descargado. En el Explorador, elija "Extraer todo".
echo 2. Abra la carpeta extraida. Debe contener ABRIR_EMERGENCY.cmd,
echo    abrir_emergency.py y REVISION.txt juntos. Si el ZIP incluye el instalador
echo    python-3.12.10-amd64.exe, mantengalo en esa misma carpeta.
echo 3. Abra ABRIR_EMERGENCY.cmd desde esa carpeta.
if not defined KIT_ARGS if not defined KIT_FIND_ONLY pause
exit /b 2

:Failed
echo No se pudo abrir Emergency. Revise el mensaje anterior y LEEME.txt.
if not defined KIT_ARGS pause
exit /b 1
