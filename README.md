# Calico Desktop Pet (60 FPS Pixel Art — Windows & Android)

Widget kucing calico bulu lebat bergaya **high-detail 32-bit pixel art** dengan animasi **locked 60 FPS stabil**, ringan RAM (~25–45 MB), transparan tanpa kotak background di Windows, dan siap rilis ke **Microsoft Store (MSIX)** serta **Google Play Store (AAB)**.

---

## Cara Install & Jalankan di Komputer Windows Bos

### Opsi 1 — Install Langsung dari Build `.exe` / `.msi` (Paling Mudah untuk Pemakaian Sehari-hari)
1. **Install Prasyarat (cukup sekali di PC Windows Bos):**
   - [Node.js LTS (v20/v22)](https://nodejs.org/)
   - [Rust (`rustup-init.exe`)](https://rustup.rs/)
   - [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) — centang **Desktop development with C++** + **Windows 10/11 SDK**
   *(WebView2 Runtime sudah terpasang otomatis di Windows 10/11.)*
2. **Buka PowerShell di folder `calico-desktop-pet` lalu jalankan:**
   ```powershell
   npm install
   npm run tauri:build:win
   ```
3. **Install aplikasinya!** Buka folder hasil build:
   - `src-tauri\target\x86_64-pc-windows-msvc\release\bundle\nsis\Calico Desktop Pet_1.0.0_x64-setup.exe` *(atau file `.msi` di folder `bundle\msi\`)*
   - Klik dua kali installer tersebut → selesai! Kucing calico langsung muncul di atas Taskbar Windows Bos.
   - *(Opsional biar jalan otomatis tiap nyalakan PC: tekan `Win + R` → ketik `shell:startup` → taruh shortcut `Calico Desktop Pet` ke folder Startup tersebut.)*

### Opsi 2 — Jalankan Cepat Mode Development (Tanpa Install)
```powershell
npm install
npm run tauri:dev
```

### Opsi 3 — Tanpa Install Rust/Android SDK di PC Lokal (Build Otomatis via GitHub Actions)
Push repo ini ke GitHub lalu jalankan workflow **Actions → Build Store Releases** (`.github/workflows/release-stores.yml`) atau push tag `git tag v1.0.0 && git push --tags` → download langsung installer `.exe`, `.msi`, `.msix`, dan Android `.aab` dari tab **Artifacts**!

---

## Cara Build untuk Microsoft Store & Google Play Store

Panduan lengkap step-by-step (Partner Center, Play Console, Data Safety, Privacy Policy, dan Signing) ada di [store/STORE_PUBLISHING_GUIDE.md](./store/STORE_PUBLISHING_GUIDE.md).

- **Microsoft Store (`.msix`):**
  ```powershell
  .\scripts\build-msix.ps1 -Publisher "CN=PUBLISHER_ID_PARTNER_CENTER_BOS" -Version "1.0.0.0"
  ```
- **Google Play Store (`.aab`):**
  ```powershell
  .\scripts\build-android-aab.ps1
  ```

---

## Fitur Utama
- **Locked 60 FPS stabil** (`Fixed60FpsLoop` fixed-timestep `16.67ms` + GPU-ready `ImageBitmap` caching + indikator `60 FPS` yang bisa diaktifkan dari menu klik kanan / System Tray).
- **7 Aktivitas Natural**: Lari-larian (akselerasi jalan → lari), Makan, Ngelus Muka, Mandi (Jilat Badan), Bermain bola benang, Nongkrong (duduk / jalan santai / rebahan telentang), dan Tidur (meringkuk / telentang saat desktop idle > 45 detik).
- **Smart Click-Through**: Area kosong tembus klik ke aplikasi Bos; kursor di atas kucing otomatis aktif untuk elus, klik, drag & drop, dan menu klik kanan.
