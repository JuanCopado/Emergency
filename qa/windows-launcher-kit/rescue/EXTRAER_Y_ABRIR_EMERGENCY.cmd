@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "EM_REC_DIR=%~dp0"
set "EM_REC_ZIP=%~1"
set "EM_REC_MODE=%~2"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -STA -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$allowed = @('caab4ff3aada973c679f5dc717f34f71cade49fe1264bfa4ee4137458c1d01bf', '4517dcb258b3d2caa4530c38a503a37244c724852c08b1a79e88e22b73eb70d0');" ^
  "function Open-Verified([string]$path) {" ^
  "if (-not [IO.File]::Exists($path)) { return };" ^
  "$stream = [IO.File]::Open($path, 'Open', 'Read', 'Read');" ^
  "$keep = $false;" ^
  "try {" ^
  "if ($stream.Length -gt 64MB) { return };" ^
  "$sha = [Security.Cryptography.SHA256]::Create();" ^
  "try { $hash = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','').ToLowerInvariant() } finally { $sha.Dispose() };" ^
  "if ($allowed -contains $hash) { $stream.Position = 0; $keep = $true; return ,$stream };" ^
  "} finally { if (-not $keep) { $stream.Dispose() } };" ^
  "};" ^
  "try {" ^
  "$zip = $null;" ^
  "if ($env:EM_REC_ZIP) {" ^
  "$zip = Open-Verified $env:EM_REC_ZIP;" ^
  "if (-not $zip) { throw 'El archivo elegido no coincide con la copia verificada de Emergency.' };" ^
  "} else {" ^
  "$downloads = $null;" ^
  "try { $downloads = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path } catch {};" ^
  "$roots = @($env:EM_REC_DIR,$downloads,(Join-Path $env:USERPROFILE 'Downloads')) | Where-Object { $_ -and [IO.Directory]::Exists($_) } | Select-Object -Unique;" ^
  "foreach ($dir in $roots) {" ^
  "$candidates = Get-ChildItem -LiteralPath $dir -Filter 'EMERGENCY_DOCUMENTO_VIVO_PR196_WINDOWS*.zip' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTimeUtc -Descending;" ^
  "foreach ($c in $candidates) { try { $zip = Open-Verified $c.FullName } catch {}; if ($zip) { break } };" ^
  "if ($zip) { break };" ^
  "};" ^
  "if (-not $zip) {" ^
  "Add-Type -AssemblyName System.Windows.Forms;" ^
  "$dialog = New-Object Windows.Forms.OpenFileDialog;" ^
  "try {" ^
  "$dialog.Title = 'Elige el ZIP de Emergency que ya descargaste';" ^
  "$dialog.Filter = 'Archivo ZIP (*.zip)|*.zip';" ^
  "if ($downloads) { $dialog.InitialDirectory = $downloads };" ^
  "if ($dialog.ShowDialog() -ne 'OK') { exit 0 };" ^
  "$zip = Open-Verified $dialog.FileName;" ^
  "if (-not $zip) { throw 'El ZIP seleccionado no coincide con la copia verificada de Emergency.' };" ^
  "} finally { $dialog.Dispose() };" ^
  "};" ^
  "};" ^
  "try {" ^
  "if (-not $env:LOCALAPPDATA) { throw 'Falta LOCALAPPDATA en esta cuenta.' };" ^
  "Write-Host ('ZIP verificado: ' + $zip.Name);" ^
  "$parent = Join-Path $env:LOCALAPPDATA 'Emergency-Evaluaciones';" ^
  "$kits = Join-Path $parent 'Kits';" ^
  "foreach ($p in @($parent,$kits)) {" ^
  "$directory = [IO.Directory]::CreateDirectory($p);" ^
  "if ($directory.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'La carpeta de evaluacion es un enlace. Use Extraer todo desde el Explorador.' };" ^
  "};" ^
  "$id = [Guid]::NewGuid().ToString('N');" ^
  "$pending = Join-Path $kits ('preparando-' + $id);" ^
  "$ready = Join-Path $kits ('Emergency-PR196-' + $id);" ^
  "Add-Type -AssemblyName System.IO.Compression;" ^
  "Add-Type -AssemblyName System.IO.Compression.FileSystem;" ^
  "$archive = [IO.Compression.ZipArchive]::new($zip,[IO.Compression.ZipArchiveMode]::Read,$true);" ^
  "try { [IO.Compression.ZipFileExtensions]::ExtractToDirectory($archive,$pending) } finally { $archive.Dispose() };" ^
  "$rev = 'e3ea4dc41d2f92d69fad0bad99c9460d948cc640';" ^
  "foreach ($name in @('ABRIR_EMERGENCY.cmd','abrir_emergency.py','REVISION.txt','Caso/Texto inicial.txt')) {" ^
  "if (-not [IO.File]::Exists((Join-Path $pending $name))) { throw ('Falta un archivo del kit: ' + $name) };" ^
  "};" ^
  "if ([IO.File]::ReadAllText((Join-Path $pending 'REVISION.txt')).Trim() -ne $rev) { throw 'La revision del kit no coincide.' };" ^
  "$zone = Get-Content -LiteralPath $zip.Name -Stream 'Zone.Identifier' -Encoding Byte -ReadCount 0 -ErrorAction SilentlyContinue;" ^
  "if ($zone) { Get-ChildItem -LiteralPath $pending -Recurse -File | ForEach-Object { Set-Content -LiteralPath $_.FullName -Stream 'Zone.Identifier' -Value $zone -Encoding Byte } };" ^
  "[IO.Directory]::Move($pending,$ready);" ^
  "Write-Host ('Carpeta extraida: ' + $ready);" ^
  "} finally { $zip.Dispose() };" ^
  "if ($env:EM_REC_MODE -eq '--solo-extraer') { exit 0 };" ^
  "Start-Process -FilePath (Join-Path $env:SystemRoot 'explorer.exe') -ArgumentList ([char]34 + $ready + [char]34);" ^
  "Push-Location -LiteralPath $ready;" ^
  "try { $cmd = Join-Path $env:SystemRoot 'System32\cmd.exe'; & $cmd /d /c ABRIR_EMERGENCY.cmd; $rc = $LASTEXITCODE } finally { Pop-Location };" ^
  "exit $rc;" ^
  "} catch { [Console]::Error.WriteLine(('Emergency: ' + $_.Exception.Message)); exit 1 };"
set "EM_REC_RC=%ERRORLEVEL%"
if not "%EM_REC_RC%"=="0" if not "%EM_REC_MODE%"=="--solo-extraer" pause
exit /b %EM_REC_RC%
