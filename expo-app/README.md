# WaktuTugas — Versi Expo (React Native + Expo Router, Tanpa Docker)

Aplikasi mobile **WaktuTugas** hasil migrasi dari Flutter ke **Expo SDK 58 + Expo Router + TypeScript**, menggunakan kembali 100% backend **Supabase Cloud** dari folder `../supabase/` tanpa membutuhkan Docker sama sekali.

## Fitur yang Dimigrasi

### Fase 1 — MVP Inti PRD
- **Autentikasi & Mode Demo Lokal**: Masuk, daftar, konfirmasi email (`Supabase Auth`) dengan sesi terenkripsi `expo-secure-store` (ber-chunking untuk JWT > 2 KB), atau coba langsung Mode Demo Lokal (dataset PRD Bagian 4.4 + kontrol jam demo).
- **Navigasi 4 Tab Expo Router**: `Ringkasan`, `Tugas`, `Waktu`, `Jadwal`, plus layar `Akun Anda`.
- **Manajemen Tugas & Waktu**: CRUD tugas (tenggat WIB `Asia/Jakarta`, sisa menit), rentang belajar mingguan & per tanggal, kegiatan rutin/sekali, dan penutupan multi-tanggal.
- **Mesin Penjadwalan 14 Hari & Konfirmasi Atomik**: Pratinjau deterministik berbasis UTC+7 WIB, deteksi revisi basi (`STALE_REVISION`), serta konfirmasi jadwal atomik via RPC `confirm_schedule`.
- **Pencatatan Progres & Cache Baca SQLite**: Tutup sesi (`completed`/`missed`) via RPC `record_progress`, cache baca luring per `user_id` di `expo-sqlite`, dan sinkronisasi otomatis saat koneksi kembali (`@react-native-community/netinfo`).

### Fase 2 — Fitur Penuh
- **Pengingat WhatsApp** (`app/whatsapp.tsx`) terhubung ke Supabase Edge Function `whatsapp-settings`.
- **Pengingat Sesi Lokal + Quiet Hours** (`app/account.tsx`) via `expo-notifications` (pilihan 5/15/30/60 menit + jam tenang lintas tengah malam WIB).
- **Timer Fokus Irama & Draf Progres Luring** (`app/session/[id].tsx`): Bebas / Pomodoro 25-5 / Fokus 50-10, tahan tutup aplikasi (berbasis cap waktu), konteks & *handoff note*, kontrak subtugas, serta simpan/kirim draf progres saat luring.
- **Impor & Ekspor `.ics` RFC 5545** (`app/time/import.tsx`, `app/(tabs)/schedule.tsx`): impor satu arah multi-zona waktu + deteksi duplikat + split lintas tengah malam WIB, serta ekspor sesi terkonfirmasi dengan pelipatan baris 75 oktet UTF-8.
- **Wawasan Belajar & Kalibrasi Estimasi** (`app/insights.tsx`, `app/task/[id].tsx`): konsistensi 14 hari, distribusi per mata kuliah, dan *Reality Factor*.
- **Simulasi & Visualisasi 14 Hari**: `ScheduleVisualizerCard`, `WeeklySummaryCard`, `CrunchIndex` peringatan dini beban tenggat, analisis kekurangan (`app/schedule/reasons.tsx`), `Cari saran waktu`, `Coba tambah waktu`, dan `Coba prioritaskan tugas`.
- **Produktivitas Harian**: Subtugas 1 tingkat, pencarian & filter tugas, duplikasi tugas `+7 hari`, Mode Hari Istirahat 1 ketukan, salin pola hari mingguan, Smart Pacing (`60/10` & `90/15`), dan panduan awal 3 langkah.

---

## Cara Menjalankan (100% Tanpa Docker)

### 1. Instalasi Dependensi
```powershell
cd expo-app
npm install
```

### 2. Konfigurasi Supabase Cloud (Opsional — Kosongkan untuk Demo Lokal)
Salin `.env.example` menjadi `.env`, lalu isi kredensial publik dari Dashboard Supabase Cloud Anda:
```env
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
```
> **Keamanan:** Jangan pernah menaruh `service_role` key di file `.env` atau kode aplikasi.

### 3. Menjalankan Server Development Lokal (Tanpa Docker)
```powershell
npx expo start
```
- Tekan `a` untuk membuka di Android Emulator, atau scan QR dengan HP (Wi-Fi yang sama).
- Untuk fitur native penuh (termasuk notifikasi lokal terjadwal Android 13+), jalankan Development Build:
  ```powershell
  $env:ANDROID_HOME = "D:\Android\Sdk"
  npx expo run:android
  ```

### 4. Pemeriksaan Kode & Pengujian Unit (Tanpa Docker)
```powershell
npm run typecheck
npm test
```

### 5. Build APK Android (Tanpa Docker)
- **Opsi A — Cloud build gratis lewat EAS Build:**
  ```powershell
  npx eas-cli@latest build -p android --profile preview
  ```
- **Opsi B — Build APK lokal di Windows (memakai Android SDK `D:\Android\Sdk` & JDK 17):**
  ```powershell
  $env:ANDROID_HOME = "D:\Android\Sdk"
  npx expo prebuild --platform android
  cd android
  .\gradlew.bat assembleRelease
  ```
