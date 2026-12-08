# Deploy OpenWA di Cloud / VPS (24/7 Tanpa Docker Lokal)

Panduan ini untuk menjalankan **OpenWA** di server cloud (Railway, Fly.io, atau VPS) agar pengingat WhatsApp dan OTP **WaktuTugas** berjalan 24/7 dengan URL HTTPS permanen.

> **Status Supabase Anda saat ini:** Edge Function `whatsapp-settings` dan `send-task-reminders` sudah **ACTIVE**, dan `WHATSAPP_CODE_SECRET` / `WHATSAPP_CRON_SECRET` sudah terpasang. Anda hanya perlu mengarahkan 3 secret OpenWA (`OPENWA_URL`, `OPENWA_SESSION_ID`, `OPENWA_API_KEY`) ke server cloud yang aktif.

---

## Opsi A — Deploy Cepat di Railway / Render / PaaS

1. Buat project baru di **Railway** (atau PaaS pilihan Anda yang mendukung Docker image + persistent volume).
2. Pilih **Deploy Docker Image** dan masukkan image resmi OpenWA:
   ```text
   ghcr.io/rmyndharis/openwa:v0.30.0
   ```
3. **Wajib pasang Persistent Volume** (misalnya mount ke `/app/data` atau direktori penyimpanan sesi OpenWA) agar sesi WhatsApp tidak ter-logout setiap kali container restart.
4. Pastikan port container (`3000`) ter-expose ke **Public Domain HTTPS** (contoh: `https://openwa-waktutugas.up.railway.app`).

---

## Opsi B — Deploy di VPS Linux (Ubuntu / Oracle Cloud Free Tier / Biznet / dll.)

1. Masuk SSH ke VPS, lalu jalankan OpenWA menggunakan Docker (atau Node.js + PM2) di server VPS:
   ```bash
   docker run -d \
     --name openwa \
     --restart unless-stopped \
     -p 127.0.0.1:3000:3000 \
     -v openwa_data:/app/data \
     ghcr.io/rmyndharis/openwa:v0.30.0
   ```
2. Pasang reverse proxy **HTTPS** di depan port `3000` (misalnya **Caddy** atau **Nginx + Certbot**, atau **Cloudflare Tunnel** permanen), lalu matikan body logging di proxy demi privasi OTP.

---

## Langkah Setelah Server OpenWA Aktif

1. **Tautkan Nomor Pengirim WhatsApp**:
   - Buka dashboard OpenWA di `https://<domain-openwa-anda>`.
   - Buat satu sesi baru (salin **UUID sesi** tersebut).
   - Buka WhatsApp di HP nomor pengirim → **Perangkat tertaut → Tautkan perangkat** → scan QR Code sampai status sesi berubah menjadi **`ready`**.

2. **Buat API Key Khusus WaktuTugas**:
   - Di dashboard OpenWA → **API Keys**, buat key baru dengan:
     - **Role**: `operator`
     - **Allowed Sessions**: `["<UUID sesi pengirim>"]`
   - Salin API key yang dihasilkan.

3. **Perbarui Secrets di Supabase Cloud**:
   Jalankan perintah berikut dari root folder `WaktuTugas` (tanpa `/api` di akhir `OPENWA_URL`):
   ```powershell
   supabase secrets set `
     OPENWA_URL=https://<domain-openwa-anda> `
     OPENWA_SESSION_ID=<UUID-sesi-anda> `
     OPENWA_API_KEY=<api-key-operator-anda>
   ```

4. **Uji di Aplikasi**:
   - Buka halaman **Pengingat tenggat** di aplikasi WaktuTugas.
   - Klik **Kirim ulang kode** → OTP 6 digit akan langsung masuk ke WhatsApp penerima!
