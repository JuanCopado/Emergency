param(
    [Parameter(Mandatory=$true)][string]$Python,
    [Parameter(Mandatory=$true)][string]$InstallRoot
)
$ErrorActionPreference = 'Stop'
# Cierre la aplicación antes de desinstalar. Solo elimina la estructura exacta de la instalación indicada.
& $Python -I -B (Join-Path $PSScriptRoot 'local_installation.py') uninstall --root $InstallRoot --confirm
if ($LASTEXITCODE -ne 0) { throw 'La desinstalación ha sido rechazada; no se ha eliminado nada ajeno a la instalación.' }
