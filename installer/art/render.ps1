# Renderiza smartscreen.html em PNG (README) e BMP (página do instalador) com o Edge em modo headless.
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$url = "file:///" + (($here -replace '\\', '/') + "/smartscreen.html")
Remove-Item "$here\smartscreen.png" -ErrorAction SilentlyContinue
$ErrorActionPreference = "Continue"   # o Edge escreve o progresso no stderr
& $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=940,380 `
  "--screenshot=$here\smartscreen.png" $url 2>&1 | Out-Null
$ErrorActionPreference = "Stop"
$t0 = Get-Date
while (-not (Test-Path "$here\smartscreen.png") -and ((Get-Date) - $t0).TotalSeconds -lt 15) { Start-Sleep -Milliseconds 200 }
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile("$here\smartscreen.png")
$bmp = New-Object System.Drawing.Bitmap $img.Width, $img.Height, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [System.Drawing.Graphics]::FromImage($bmp); $g.Clear([System.Drawing.Color]::White); $g.DrawImage($img, 0, 0, $img.Width, $img.Height); $g.Dispose()
$bmp.Save("$here\smartscreen.bmp", [System.Drawing.Imaging.ImageFormat]::Bmp)
$bmp.Dispose(); $img.Dispose()
"OK: smartscreen.png / smartscreen.bmp"
