# Panduan Rilis ke Microsoft Store & Google Play Store

Project **Calico Desktop Pet** (`com.bos.calicodesktoppet`) sudah disiapkan *dual-platform* dengan Tauri v2, locked **60 FPS**, dan 100% offline/tanpa pelacakan data.

---

## A. Persiapan Umum (Untuk Kedua Store)

1. **Host Privacy Policy**:
   - Edit email kontak di [privacy-policy.html](./privacy-policy.html).
   - Upload ke GitHub Pages / Netlify / website Bos agar punya URL publik (mis. `https://username.github.io/calico-desktop-pet/privacy-policy.html`). URL ini wajib diisi di Microsoft Partner Center & Google Play Console.

2. **Teks Listing Siap Pakai (Copy-Paste)**:
   - **App Name**: `Calico Desktop Pet`
   - **Short Description (ID, maks 80 karakter)**:
     `Kucing calico pixel-art 60 FPS yang menemani aktivitas desktop & layar kamu!`
   - **Short Description (EN, maks 80 chars)**:
     `Cozy 60 FPS pixel-art fluffy calico pet with 7 natural interactive activities!`
   - **Full Description (ID)**:
     > Hadirkan kucing calico bulu lebat bergaya pixel-art detail yang hidup di layar kamu dengan animasi **60 FPS stabil** dan ramah RAM!
     >
     > **7 Aktivitas Natural:**
     > - **Lari-larian (Zoomies)** — lincah berlari di sepanjang layar saat kamu lagi aktif
     > - **Makan** — muncul mangkuk keramik saat jam makan atau lapar
     > - **Ngelus Muka** — cuci muka gemes pakai cakar bulu setelah makan
     > - **Mandi (Jilat Badan)** — merapikan bulu calico lebatnya dengan tenang
     > - **Bermain** — mengendap & menerkam bola benang merah
     > - **Nongkrong** — duduk manis, jalan santai, atau rebahan telentang pamer perut putih
     > - **Tidur** — meringkuk atau telentang pulas saat desktop sedang santai/idle
     >
     > **Interaksi Langsung:** Elus untuk melihat efek hati, klik untuk menyapa, atau drag & drop ke mana pun di layar. 100% offline, tanpa iklan, tanpa pengumpulan data pribadi.

---

## B. Rilis ke Microsoft Store (Windows — MSIX)

### 1. Daftar & Reserve Nama Aplikasi
- Daftar akun developer di [Microsoft Partner Center](https://partner.microsoft.com/) (biaya sekali bayar individu ~$19 USD).
- Buat produk baru → Reserve nama **Calico Desktop Pet**.
- Buka menu **Product management → Product Identity**, salin nilai:
  - `Package/Identity/Name`
  - `Package/Identity/Publisher` (`CN=...`)
  - `Package/Properties/PublisherDisplayName`

### 2. Build Paket `.msix`
Di komputer Windows Bos (pastikan Node.js, Rust, Visual Studio C++ Build Tools + Windows 10/11 SDK terpasang):
```powershell
.\scripts\build-msix.ps1 -Publisher "CN=PASTE_PUBLISHER_ID_BOS" -Version "1.0.0.0"
```
File hasil ada di: `dist-msix\CalicoDesktopPet_1.0.0.0_x64.msix`.

### 3. Upload ke Partner Center
- **Packages**: Upload `CalicoDesktopPet_1.0.0.0_x64.msix` (Microsoft Store menandatangani sertifikat Store secara otomatis!).
- **Store Listing Assets**: Gunakan aset di `store/microsoft-store/Assets/` + screenshot aplikasi.
- **Age Ratings**: IARC → `Everyone / 3+`.
- **Certification Notes (untuk reviewer Microsoft Store)**:
  > *"This desktop pet uses standard local Win32 APIs (`GetLastInputInfo`, `GetCursorPos`, `GetForegroundWindow`, `GetSystemTimes`) strictly in-memory on the user's device to react with cute cat animations. No data is stored or transmitted. The transparent overlay uses smart click-through so desktop clicks are unobstructed. Users can configure or exit via right-click on the cat or the System Tray icon."*

---

## C. Rilis ke Google Play Store (Android — AAB)

### 1. Prasyarat Build Android
- Install **Android Studio** (Android SDK Platform 35+, NDK r26+, Command-line Tools).
- Set environment variable di Windows: `ANDROID_HOME`, `NDK_HOME`, dan `JAVA_HOME` (JDK 17).
- Buat Upload Keystore (sekali saja — **simpan backup file `.jks` di tempat aman!**):
  ```powershell
  keytool -genkey -v -keystore calico-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias calico-upload
  ```

### 2. Init & Build `.aab`
```powershell
.\scripts\build-android-aab.ps1
```
Lalu salin `store/google-play/keystore.properties.example` → `src-tauri/gen/android/keystore.properties`, isi password keystore Bos, dan jalankan ulang `npm run tauri:android:aab` agar menghasilkan signed **`.aab`** di:
`src-tauri\gen\android\app\build\outputs\bundle\universalRelease\app-universal-release.aab`

### 3. Upload ke Google Play Console
- Daftar akun Google Play Developer ($25 USD sekali bayar).
- **Store Listing Assets** (sudah siap pakai di `store/google-play/assets/`):
  - App Icon (512×512): `store/google-play/assets/play-icon-512.png`
  - Feature Graphic (1024×500): `store/google-play/assets/feature-graphic-1024x500.png`
- **Data Safety Form**:
  - *"Does your app collect or share any of the required user data types?"* → **No**
- **Ads**: **No, my app does not contain ads**
- **Content Rating**: **Everyone / PEGI 3 / 3+**
- **Closed Testing** (syarat akun personal Google Play baru): Jalankan 14 hari closed test dengan minimal 12 tester sebelum membuka rilis Production.
