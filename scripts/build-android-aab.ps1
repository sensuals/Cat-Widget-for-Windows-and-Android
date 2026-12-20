<#
.SYNOPSIS
  Inisialisasi (jika belum) dan build signed Android App Bundle (.aab) untuk Google Play Store!

.EXAMPLE
  .\scripts\build-android-aab.ps1
#>

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "[1/3] Checking Rust Android targets..." -ForegroundColor Cyan
rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android

if (-not (Test-Path (Join-Path $Root "src-tauri\gen\android"))) {
  Write-Host "[2/3] Initializing Tauri v2 Android project..." -ForegroundColor Cyan
  npm install
  npm run tauri:android:init
} else {
  Write-Host "[2/3] Android project already initialized, skipping init." -ForegroundColor Gray
}

Write-Host "[3/3] Building Google Play Store Android App Bundle (.aab)..." -ForegroundColor Cyan
npm run tauri:android:aab

Write-Host "`nSelesai! File .aab ada di:" -ForegroundColor Green
Write-Host "  src-tauri\gen\android\app\build\outputs\bundle\universalRelease\app-universal-release.aab" -ForegroundColor Yellow
