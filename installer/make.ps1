# Monta o Chest HUD para distribuir e gera o instalador.
#   powershell -ExecutionPolicy Bypass -File installer\make.ps1 [-Version 1.0.1]
# Saída: build\installer\ChestHUD_Setup_<versão>.exe
# Precisa nesta máquina: Python 3.14 em C:\Python314, .NET 8 SDK e Inno Setup 6.
param([string]$Version = "1.0.0", [string]$PyHome = "C:\Python314")
$ErrorActionPreference = "Stop"
$root  = Split-Path $PSScriptRoot -Parent
$app   = Join-Path $root "build\app"

if (Test-Path $app) { Remove-Item $app -Recurse -Force }
New-Item -ItemType Directory -Force $app | Out-Null

# 1) código do app + interface (sem app.py antigo, sem .bat de desenvolvimento)
"server.py", "core.py", "skins.py", "updater.py", "ranking.py", "i18n.py" | ForEach-Object { Copy-Item (Join-Path $root $_) $app }
# versão instalada (o atualizador compara com a última release do GitHub)
Set-Content -Encoding ascii (Join-Path $app "version.txt") $Version
Copy-Item (Join-Path $root "web") (Join-Path $app "web") -Recurse
Copy-Item (Join-Path $root "launcher\ChestHUD.ico") $app

# 2) parser autossuficiente (não precisa de .NET instalado)
Write-Host "== parser"
dotnet publish (Join-Path $root "parser\ChestJson") -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true `
  -p:EnableCompressionInSingleFile=true -p:DebugType=none -o (Join-Path $app "parser") | Out-Null
if ($LASTEXITCODE -ne 0) { throw "dotnet publish falhou" }

# 3) Python embutido, só com o que o app usa
Write-Host "== python"
$py = Join-Path $app "python"
New-Item -ItemType Directory -Force (Join-Path $py "DLLs") | Out-Null
"python.exe", "pythonw.exe", "python3.dll", "python314.dll", "vcruntime140.dll", "vcruntime140_1.dll", "LICENSE.txt" |
  ForEach-Object { Copy-Item (Join-Path $PyHome $_) $py }
Get-ChildItem (Join-Path $PyHome "DLLs") -File |
  Where-Object { $_.Name -notmatch '^(tcl|tk|_tkinter|_test|_ctypes_test|sqlite3|_sqlite3|winsound|_remote_debugging)|\.(ico|cat)$' } |
  Copy-Item -Destination (Join-Path $py "DLLs")
robocopy (Join-Path $PyHome "Lib") (Join-Path $py "Lib") /E /NFL /NDL /NJH /NJS /NP `
  /XD test tests idlelib tkinter turtledemo ensurepip site-packages lib2to3 pydoc_data __pycache__ sqlite3 venv __phello__ | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy falhou" }
# caminho isolado: Lib, DLLs e a pasta do app (ignora qualquer Python já instalado no PC do jogador)
Set-Content -Encoding ascii (Join-Path $py "python314._pth") "Lib`r`nDLLs`r`n.."
# pré-compila a biblioteca padrão (1ª abertura mais rápida)
& (Join-Path $py "python.exe") -m compileall -q -j 0 (Join-Path $py "Lib") | Out-Null

# 4) lançador
Write-Host "== lançador"
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root "launcher\build.ps1") -Out (Join-Path $app "Chest HUD.exe")
if ($LASTEXITCODE -ne 0) { throw "lançador falhou" }

$mb = (Get-ChildItem $app -Recurse -File | Measure-Object Length -Sum).Sum / 1MB
Write-Host ("== pacote: {0:N1} MB" -f $mb)

# 5) instalador (a imagem do aviso do Windows é gerada a partir de installer\art\smartscreen.html)
Write-Host "== instalador"
if (-not (Test-Path (Join-Path $PSScriptRoot "art\smartscreen.bmp")) -or -not (Test-Path (Join-Path $PSScriptRoot "art\smartscreen_en.bmp"))) {
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot "art\render.ps1")
}
& "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe" /Q "/DAppVer=$Version" (Join-Path $PSScriptRoot "ChestHUD.iss")
if ($LASTEXITCODE -ne 0) { throw "ISCC falhou" }
Get-ChildItem (Join-Path $root "build\installer") | ForEach-Object { "{0}  {1:N1} MB" -f $_.FullName, ($_.Length / 1MB) }
