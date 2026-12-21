<#
.SYNOPSIS
  Build Calico Desktop Pet dan bungkus menjadi paket .msix siap upload ke Microsoft Store!

.EXAMPLE
  .\scripts\build-msix.ps1
  .\scripts\build-msix.ps1 -Publisher "CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX" -Version "1.0.0.0"
  .\scripts\build-msix.ps1 -SkipBuild -Version "1.0.0.0"
#>

param(
  [string]$Publisher = "",
  [string]$Version = "1.0.0.0",
  [string]$SignPfx = "",
  [string]$SignPassword = "",
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

if (-not $SkipBuild) {
  Write-Host "[1/4] Building Tauri v2 Windows Release..." -ForegroundColor Cyan
  npm install
  npm run tauri:build:win
  if ($LASTEXITCODE -ne 0) { throw "Tauri Windows build gagal!" }
} else {
  Write-Host "[1/4] Skipping Tauri build (-SkipBuild)." -ForegroundColor Gray
}

$ExePath = Join-Path $Root "src-tauri\target\x86_64-pc-windows-msvc\release\calico-desktop-pet.exe"
if (-not (Test-Path $ExePath)) {
  $ExePath = Join-Path $Root "src-tauri\target\release\calico-desktop-pet.exe"
}
if (-not (Test-Path $ExePath)) {
  throw "Executable calico-desktop-pet.exe tidak ditemukan setelah build!"
}

Write-Host "[2/4] Staging MSIX layout..." -ForegroundColor Cyan
$OutDir = Join-Path $Root "dist-msix"
$StageDir = Join-Path $OutDir "staging"
if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }
New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "Assets") | Out-Null

Copy-Item $ExePath (Join-Path $StageDir "calico-desktop-pet.exe")
Copy-Item (Join-Path $Root "store\microsoft-store\Assets\*") (Join-Path $StageDir "Assets\")

$ManifestSrc = Join-Path $Root "store\microsoft-store\AppxManifest.xml"
$ManifestDst = Join-Path $StageDir "AppxManifest.xml"
$ManifestXml = Get-Content $ManifestSrc -Raw
if ($Publisher -ne "") {
  $ManifestXml = $ManifestXml -creplace 'Publisher="[^"]+"', "Publisher=`"$Publisher`""
}
# Case-sensitive -creplace so XML header <?xml version="1.0"?> is NEVER modified!
$ManifestXml = $ManifestXml -creplace 'Version="[^"]+"', "Version=`"$Version`""
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($ManifestDst, $ManifestXml, $Utf8NoBom)

Write-Host "[3/4] Locating Windows SDK makeappx.exe..." -ForegroundColor Cyan
$SdkRoot = "${env:ProgramFiles(x86)}\Windows Kits\10\bin"
$MakeAppx = Get-ChildItem -Path $SdkRoot -Filter "makeappx.exe" -Recurse -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -match "\\x64\\" } |
  Sort-Object FullName -Descending |
  Select-Object -First 1

if (-not $MakeAppx) {
  throw "makeappx.exe tidak ditemukan. Install Windows 10/11 SDK lewat Visual Studio Installer."
}

$MsixOut = Join-Path $OutDir "CalicoDesktopPet_${Version}_x64.msix"
if (Test-Path $MsixOut) { Remove-Item -Force $MsixOut }

Write-Host "[4/4] Packing MSIX: $MsixOut" -ForegroundColor Cyan
& $MakeAppx.FullName pack /d $StageDir /p $MsixOut /o
if ($LASTEXITCODE -ne 0) {
  throw "makeappx.exe gagal dengan exit code $LASTEXITCODE"
}

if ($SignPfx -ne "") {
  $SignTool = Get-ChildItem -Path $SdkRoot -Filter "signtool.exe" -Recurse -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match "\\x64\\" } |
    Sort-Object FullName -Descending |
    Select-Object -First 1
  if ($SignTool) {
    Write-Host "Signing MSIX for local sideload test..." -ForegroundColor Yellow
    & $SignTool.FullName sign /fd SHA256 /f $SignPfx /p $SignPassword $MsixOut
    if ($LASTEXITCODE -ne 0) {
      throw "signtool.exe gagal dengan exit code $LASTEXITCODE"
    }
  }
}

Write-Host "`nSelesai! Paket MSIX siap di: $MsixOut" -ForegroundColor Green
Write-Host "Upload langsung ke Microsoft Partner Center (Store akan menandatangani otomatis saat publish)." -ForegroundColor Gray
