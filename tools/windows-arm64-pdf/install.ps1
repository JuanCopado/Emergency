#requires -Version 7.4
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $Wheelhouse,
    [Parameter(Mandatory)][string] $Destination,
    [string] $Python = 'python.exe'
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

# Run the check in the selected interpreter. The host can emulate x64.
$check = @"
import sys, sysconfig
if (sys.implementation.name != 'cpython' or sys.version_info[:2] != (3, 13)
        or sysconfig.get_platform() != 'win-arm64' or sysconfig.get_config_var('Py_GIL_DISABLED')):
    raise SystemExit('Expected native Windows ARM64 CPython 3.13 with the standard GIL.')
"@
& $Python -I -B -c $check
$folder = (Resolve-Path -LiteralPath $Wheelhouse).ProviderPath
$lock = Join-Path $PSScriptRoot 'requirements.lock'
$expected = foreach ($line in Get-Content -LiteralPath $lock) {
    if ($line -notmatch '^[a-z0-9-]+==[0-9.]+ --hash=sha256:([a-f0-9]{64})$') {
        throw 'Invalid PDF requirements lock.'
    }
    $Matches[1]
}
$actual = foreach ($file in Get-ChildItem -LiteralPath $folder -Force) {
    if ($file.PSIsContainer -or $file.LinkType -or $file.Extension -ne '.whl') {
        throw 'Expected only regular wheel files in the local wheelhouse.'
    }
    (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
}
if (@($expected).Count -ne 5 -or @($actual).Count -ne 5 -or (Compare-Object $expected $actual)) {
    throw 'Wrong wheel set or SHA-256 mismatch.'
}

# Reserve a new directory before venv creation. Never reuse or delete a destination.
$dest = [IO.Path]::GetFullPath($Destination, $PWD.ProviderPath)
$null = New-Item -ItemType Directory -Path $dest
$venvPython = Join-Path $dest 'Scripts/python.exe'
$prior = $env:PIP_CONFIG_FILE
try {
    $env:PIP_CONFIG_FILE = 'nul'
    & $Python -I -B -m venv $dest
    & $venvPython -I -B -m pip --isolated --disable-pip-version-check --no-cache-dir install --no-index --only-binary=:all: --require-hashes --find-links $folder -r $lock
    & $venvPython -I -B -m pip --isolated check
    & $venvPython -I -B -c 'import PIL._imaging, reportlab.pdfbase.ttfonts, bidi.algorithm, bidi.bidi, uharfbuzz._harfbuzz'
    Write-Output "PDF runtime verified: $venvPython"
}
finally {
    $env:PIP_CONFIG_FILE = $prior
}
