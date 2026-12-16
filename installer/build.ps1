$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$release = Join-Path $root 'release'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw 'The Windows .NET Framework C# compiler was not found.' }

$command = Get-Command ISCC.exe -ErrorAction SilentlyContinue
$iscc = if ($command) { $command.Source } else {
    Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Inno Setup 6_is1',
        'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Inno Setup 6_is1',
        'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Inno Setup 6_is1' -ErrorAction SilentlyContinue |
        Where-Object InstallLocation | ForEach-Object { Join-Path $_.InstallLocation 'ISCC.exe' } |
        Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $iscc) { throw 'Inno Setup 6 was not found. Install it with: winget install JRSoftware.InnoSetup' }

Push-Location $root
try {
    npm.cmd run build:installer
    if ($LASTEXITCODE -ne 0) { throw "Game build failed ($LASTEXITCODE)." }
} finally { Pop-Location }

New-Item -ItemType Directory -Force $release | Out-Null
$version = (Get-Content -Raw (Join-Path $root 'package.json') | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'The package version must be MAJOR.MINOR.PATCH.' }

Add-Type -AssemblyName System.Drawing
$bitmap = New-Object Drawing.Bitmap 64, 64
$graphics = [Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
$background = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(20, 29, 49))
$rose = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(254, 125, 160))
$gold = New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(250, 227, 126))
$png = New-Object IO.MemoryStream
$icon = Join-Path $release 'FartBubbles.ico'
try {
    $graphics.FillEllipse($background, 1, 1, 62, 62)
    $graphics.FillEllipse($rose, 10, 21, 30, 30)
    $graphics.FillEllipse($gold, 35, 13, 20, 20)
    $graphics.FillEllipse([Drawing.Brushes]::White, 16, 26, 6, 6)
    $graphics.FillEllipse([Drawing.Brushes]::White, 39, 17, 4, 4)
    $bitmap.Save($png, [Drawing.Imaging.ImageFormat]::Png)
    $writer = New-Object IO.BinaryWriter ([IO.File]::Create($icon))
    try {
        $writer.Write([byte[]]@(0, 0, 1, 0, 1, 0, 64, 64, 0, 0, 1, 0, 32, 0))
        $writer.Write([int]$png.Length)
        $writer.Write([int]22)
        $writer.Write($png.ToArray())
    } finally { $writer.Dispose() }
} finally {
    $png.Dispose(); $graphics.Dispose(); $bitmap.Dispose(); $background.Dispose(); $rose.Dispose(); $gold.Dispose()
}

$exe = Join-Path $release 'FartBubbles.exe'
& $csc /nologo /target:winexe /optimize+ "/out:$exe" "/win32icon:$icon" /r:System.Windows.Forms.dll (Join-Path $PSScriptRoot 'FartBubbles.cs')
if ($LASTEXITCODE -ne 0) { throw "Launcher compilation failed ($LASTEXITCODE)." }
& $iscc /Qp "/DAppVersion=$version" (Join-Path $PSScriptRoot 'FartBubbles.iss')
if ($LASTEXITCODE -ne 0) { throw "Installer compilation failed ($LASTEXITCODE)." }
