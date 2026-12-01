# Gera ChestHUD.ico (a partir de icon256.png) e compila o lançador (padrão: "Chest HUD.exe" na Área de Trabalho).
param([string]$Out = (Join-Path ([Environment]::GetFolderPath("Desktop")) "Chest HUD.exe"))
$ErrorActionPreference = "Stop"
$here = $PSScriptRoot
Add-Type -AssemblyName System.Drawing

# ICO com várias resoluções (cada entrada guarda um PNG)
$src = [System.Drawing.Image]::FromFile("$here\icon256.png")
$sizes = 256, 64, 48, 32, 24, 16
$pngs = foreach ($s in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap $s, $s
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = "HighQualityBicubic"; $g.SmoothingMode = "HighQuality"; $g.PixelOffsetMode = "HighQuality"
    $g.DrawImage($src, 0, 0, $s, $s); $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
    , $ms.ToArray()
}
$src.Dispose()
$icoStream = New-Object System.IO.MemoryStream
$w = New-Object System.IO.BinaryWriter $icoStream
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]; $b = if ($s -ge 256) { 0 } else { $s }
    $w.Write([byte]$b); $w.Write([byte]$b); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([uint16]1); $w.Write([uint16]32)
    $w.Write([uint32]$pngs[$i].Length); $w.Write([uint32]$offset)
    $offset += $pngs[$i].Length
}
foreach ($p in $pngs) { $w.Write($p) }
$w.Flush()
[System.IO.File]::WriteAllBytes("$here\ChestHUD.ico", $icoStream.ToArray())

$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:winexe /optimize "/win32icon:$here\ChestHUD.ico" "/out:$Out" `
    /r:System.Windows.Forms.dll "$here\ChestHUD.cs"
if ($LASTEXITCODE -ne 0) { throw "csc falhou" }
"OK: $Out"
