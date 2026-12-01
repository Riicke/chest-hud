# Renderiza smartscreen.html (pt) e smartscreen_en.html (en) em PNG (README) e BMP (página do instalador)
# com o Edge em modo headless.
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
Add-Type -AssemblyName System.Drawing
foreach ($name in "smartscreen", "smartscreen_en") {
  $url = "file:///" + (($here -replace '\\', '/') + "/$name.html")
  Remove-Item "$here\$name.png" -ErrorAction SilentlyContinue
  $ErrorActionPreference = "Continue"   # o Edge escreve o progresso no stderr
  & $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --window-size=940,380 `
    "--screenshot=$here\$name.png" $url 2>&1 | Out-Null
  $ErrorActionPreference = "Stop"
  $t0 = Get-Date
  while (-not (Test-Path "$here\$name.png") -and ((Get-Date) - $t0).TotalSeconds -lt 15) { Start-Sleep -Milliseconds 200 }
  $img = [System.Drawing.Image]::FromFile("$here\$name.png")
  $bmp = New-Object System.Drawing.Bitmap $img.Width, $img.Height, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp); $g.Clear([System.Drawing.Color]::White); $g.DrawImage($img, 0, 0, $img.Width, $img.Height); $g.Dispose()
  $bmp.Save("$here\$name.bmp", [System.Drawing.Imaging.ImageFormat]::Bmp)
  $bmp.Dispose(); $img.Dispose()
  "OK: $name.png / $name.bmp"
}
