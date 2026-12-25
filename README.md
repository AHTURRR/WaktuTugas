<div align="center">

# WaktuTugas

**Asisten jadwal tugas & fokus kuliah untuk mahasiswa — ubah tumpukan deadline jadi rencana harian yang realistis.**

[![Live Web App](https://img.shields.io/badge/Live%20App-waktutugas.vercel.app-3B49FF?style=for-the-badge)](https://waktutugas.vercel.app)
[![Expo](https://img.shields.io/badge/Expo-React%20Native-131229?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Edge%20Functions-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)

[Buka Aplikasi Web](https://waktutugas.vercel.app) · [Kebijakan Privasi](https://waktutugas.vercel.app/privacy) · [Ketentuan Layanan](https://waktutugas.vercel.app/terms) · [PRD Proyek](PRD_WaktuTugas_Ahmad_Turmudi_60324069.md)

</div>

---

## Tentang Proyek

**WaktuTugas** membantu mahasiswa mengalokasikan sisa pengerjaan tugas ke rentang waktu luang yang benar-benar tersedia sebelum tenggat, melihat pratinjau jadwal 14 hari (WIB), mengonfirmasi jadwal secara atomik, serta menjaga ritme belajar harian lewat sesi fokus, pengingat otomatis, dan bot WhatsApp.

| Informasi | Detail |
| :--- | :--- |
| **Pemilik Proyek** | Ahmad Turmudi (NIM `60324069`) |
| **Mata Kuliah** | Pemrograman Berbasis Platform (`INF2528`) — UIN K.H. Abdurrahman Wahid Pekalongan |
| **Aplikasi Web** | https://waktutugas.vercel.app |
| **Platform** | Web (Vercel), Android & iOS (Expo / React Native) |

---

## Fitur Utama

| Fitur | Deskripsi |
| :--- | :--- |
| **Penjadwal Otomatis 14 Hari (WIB)** | Menyusun sesi pengerjaan tugas ke dalam jam luang tanpa menabrak jadwal kuliah atau kegiatan rutin, lengkap dengan pratinjau, simulasi kapasitas/prioritas, dan konfirmasi atomik. |
| **Workspace Tugas Ala Notion & Study Copilot** | Tampilan tugas **List**, **Board (Kanban)**, dan **Table**, catatan blok & checklist dengan *slash commands* (`/judul`, `/todo`, `/poin`, `/info`), template tugas matkul 1-klik, serta **Study Copilot** (*Outline*, *Estimate*, *Strategy*). |
| **Auto-Input Tugas (Chat WA & OCR Foto)** | Tempel chat pengumuman grup WhatsApp atau unggah foto pengumuman untuk mengekstrak judul, mata kuliah, estimasi, dan tenggat tugas secara otomatis. |
| **Quick-Start 30 Detik & Quick Search (`Ctrl+K`)** | Onboarding cepat dengan preset jam belajar dan pencarian global instan (`Ctrl+K`) untuk lompat ke tugas, sesi, atau halaman mana saja. |
| **Smart Subtask Breakdown & Zero-Guilt Reschedule** | Pecah tugas besar menjadi subtugas terukur dan tata ulang sesi yang terlewat otomatis ke slot kosong berikutnya tanpa hukuman *streak*. |
| **Sesi Fokus Pomodoro + Ambient & Foto Sesi** | Timer fokus dengan suara ambient, pencatatan *handoff note*, serta unggah dokumentasi foto per sesi yang terpin di kalender dan tersimpan di **Galeri Jadwal**. |
| **Weekly Wrapped (IG Story & WA)** | Kartu ringkasan belajar mingguan dengan persona fokus, siap diekspor sebagai gambar **IG Story (9:16 PNG)** atau dibagikan ke WhatsApp. |
| **Papan Tugas Kelas Real-Time (`/kelas/[code]`)** | Bagikan daftar tugas mata kuliah ke teman sekelas lewat tautan publik real-time berbasis **Supabase Realtime** atau kode impor sekali klik. |
| **Morning Brief 07:00 WIB & Pengingat Otomatis** | Ringkasan agenda pagi dan pengingat tenggat otomatis melalui Email (Brevo) dan WhatsApp, plus notifikasi lokal dengan *Quiet Hours*. |
| **Bot WhatsApp Interaktif** | Kelola tugas langsung dari chat WhatsApp menggunakan perintah cepat (`/tugas`, `/jadwal`, `/tambah`, `/selesai`, dll.). |
| **Sinkronisasi Cloud & Mode Offline** | Login Google OAuth / Email via Supabase Auth, transaksi aman berbasis RLS + RPC ber-revisi, impor/ekspor kalender `.ics` & Google Calendar, serta Mode Gelap & Terang. |

---

## Tech Stack

- **Frontend Utama (`expo-app/`)**: React Native `0.88`, Expo `58`, Expo Router, TypeScript, Vitest
- **Backend & Database (`supabase/`)**: Supabase PostgreSQL, Row Level Security (RLS), Transactional RPC (`SECURITY DEFINER`), Supabase Realtime, Supabase Storage, Supabase Auth (Google OAuth & Email), `pg_cron`
- **Serverless & Automasi**: Supabase Edge Functions (`Deno`), Brevo Email API, OpenWA (WhatsApp Bot & Reminder)
- **Hosting**: Vercel (Auto-deploy dari branch `main`)

---

## Struktur Repositori

```text
WaktuTugas/
├── expo-app/                 # Aplikasi utama (Web, Android, iOS) — Expo Router + TypeScript
│   ├── app/                  # Halaman & routing (tabs, welcome, setup, auth, task, time, schedule, session, gallery, insights, kelas/[code], whatsapp, account, privacy, terms)
│   ├── src/                  # Domain planner & Study Copilot, service Supabase/Realtime/Storage/OCR, komponen UI, tema, audio ambient
│   └── tests/                # 15 suite unit test Vitest (planner, copilot, wrapped, OCR parser, class board, session docs, audio, audit/hardening regression)
├── supabase/
│   ├── migrations/           # Skema SQL, RLS, RPC atomik, subtasks, email/morning brief cron, dokumentasi foto sesi, live class boards, security hardening (001–013)
│   └── functions/            # Edge Functions: whatsapp-bot, whatsapp-settings, send-task-reminders, send-morning-brief (+ suite test)
├── docs/                     # Dokumentasi API, pemetaan fitur, panduan WhatsApp, catatan progres, dan hasil uji
├── lib/, android/, test/     # Implementasi awal versi Flutter (arsip / referensi)
└── PRD_WaktuTugas_Ahmad_Turmudi_60324069.md
```

---

## Menjalankan Secara Lokal

### 1. Prasyarat
- Node.js `>= 20` dan `npm`
- Akun/proyek [Supabase](https://supabase.com) (atau jalankan mode demo lokal tanpa konfigurasi backend)
- Aplikasi **Expo Go** di HP untuk pratinjau mobile

### 2. Konfigurasi Environment
Buat file `expo-app/.env` dengan kredensial publishable Supabase Anda:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
```

> **Keamanan:** Hanya gunakan *publishable / anon key* pada sisi klien. Jangan pernah menyimpan `service_role` key atau API secret di dalam repositori.

### 3. Instalasi & Jalankan Aplikasi

```powershell
cd expo-app
npm install

# Jalankan versi Web
npm run web

# Jalankan untuk mobile (Expo Go)
npm run start
```

### 4. Pemeriksaan Kualitas & Pengujian

```powershell
cd expo-app

# TypeScript check
npm run typecheck

# Unit tests (Vitest)
npm test
```

---

## Backend Supabase & Edge Functions

### Migrasi Database (`supabase/migrations/`)
1. `001_schema.sql` — Tabel inti (`planner_state`, `tasks`, `time_windows`, `activities`, `sessions`) dan constraint integritas
2. `002_policies.sql` — Row Level Security (RLS) ketat per pengguna
3. `003_rpc.sql` — Snapshot & mutator RPC atomik ber-revisi (`expected_revision`)
4. `004_whatsapp_reminders.sql` — Pengaturan dan log pengingat WhatsApp
5. `005_subtasks.sql` — Dukungan subtugas dan progres otomatis
6. `006_human_centered_update.sql` — Pembaruan skema untuk fitur ramah mahasiswa (catatan, tautan referensi, `focus_mode`, `handoff_note`, `measured_focus_minutes`)
7. `007_email_reminders.sql` & `008_reminder_cron.sql` — Pengingat email otomatis & jadwal `pg_cron`
8. `009_allow_early_session_close.sql` — Penyelesaian sesi belajar lebih awal
9. `010_morning_brief.sql` — Jadwal `pg_cron` Morning Brief 07:00 WIB
10. `011_session_documentation.sql` — Tabel `session_photos` dan bucket Storage privat `session-docs` per pengguna untuk dokumentasi foto sesi
11. `012_live_class_boards.sql` — Tabel `class_boards` dengan publikasi `supabase_realtime` dan RPC `increment_class_board_member` untuk tautan tugas kelas publik (`/kelas/[code]`)
12. `013_security_hardening.sql` — Hardening RLS/constraint `session_photos` & `class_boards`, pembatasan kolom `anon` (sembunyikan `owner_id`), batas ukuran `tasks_json`, dan batas atas counter member

### Edge Functions (`supabase/functions/`)
- `whatsapp-bot` — Webhook penerima pesan WhatsApp & parser perintah
- `whatsapp-settings` — Pengelolaan nomor WhatsApp dan preferensi pengingat pengguna
- `send-task-reminders` — Pengiriman pengingat tugas via Email & WhatsApp
- `send-morning-brief` — Pengiriman ringkasan agenda pagi harian (07:00 WIB)

### Perintah Bot WhatsApp
Kirim perintah berikut ke nomor bot WaktuTugas setelah nomor WhatsApp terhubung di menu **Akun**:

| Perintah | Fungsi |
| :--- | :--- |
| `/menu` | Menampilkan daftar semua perintah |
| `/tugas` | Melihat daftar tugas aktif |
| `/besok` | Melihat tugas dengan tenggat besok |
| `/terlewat` | Melihat tugas atau sesi yang terlewat |
| `/semua` | Melihat seluruh tugas beserta statusnya |
| `/cari <kata>` | Mencari tugas berdasarkan judul/mata kuliah |
| `/jadwal` | Menampilkan jadwal sesi fokus hari ini |
| `/ringkasan` | Ringkasan beban tugas dan progres |
| `/tambah <judul> \| <durasi> \| <tenggat>` | Menambahkan tugas baru langsung dari chat |
| `/selesai <nomor/id>` | Menandai tugas sebagai selesai |

Panduan lengkap konfigurasi OpenWA & webhook tersedia di [`docs/WHATSAPP_REMINDERS.md`](docs/WHATSAPP_REMINDERS.md).

---

## Dokumentasi Tambahan

- [PRD WaktuTugas](PRD_WaktuTugas_Ahmad_Turmudi_60324069.md)
- [Kontrak API & RPC](docs/API.md)
- [Panduan Pengingat & Bot WhatsApp](docs/WHATSAPP_REMINDERS.md)
- [Catatan Progres](docs/PROGRESS.md)
- [Hasil Pengujian](docs/TEST_RESULTS.md)
