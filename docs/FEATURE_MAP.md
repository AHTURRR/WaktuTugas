# Pemetaan Fitur & Arsitektur WaktuTugas (v3.0 — Expo + Supabase)

Dokumen ini memetakan seluruh fitur, rute antarmuka, mesin penjadwalan deterministik, modul produktivitas terbaru (Workspace ala Notion, Study Copilot, OCR Auto-Input, Live Class Boards, Dokumentasi Foto Sesi, Weekly Wrapped), serta layanan backend pada proyek aktif **WaktuTugas** (`expo-app/` + `supabase/`).

> **Catatan arsip:** Implementasi awal berbasis Flutter (`lib/`, `android/`, `test/`) dipertahankan di repositori sebagai arsip/referensi historis; seluruh pengembangan dan rilis produksi berjalan di `expo-app/` (Web via Vercel, Android & iOS via Expo Router).

---

## 1. Diagram Alur & Arsitektur Fitur

```mermaid
flowchart TD
    Landing["Welcome / Landing & Quick Setup"] --> Auth["Auth & Akun (Google OAuth / Email / Demo)"]
    Auth --> Shell["Shell 4 Tab + Floating Pill Dock + Quick Search (Ctrl+K)"]

    Shell --> Home["Tab 1: Ringkasan (home.tsx)"]
    Shell --> Tasks["Tab 2: Tugas (tasks.tsx)"]
    Shell --> Time["Tab 3: Waktu (time.tsx)"]
    Shell --> Schedule["Tab 4: Jadwal (schedule.tsx)"]

    Home --> QuickSetup["Quick-Start 30 Detik & Template Matkul"]
    Home --> Crunch["Peringatan Beban Tenggat (CrunchIndex)"]
    Home --> DraftSync["Sinkronisasi Draf Progres Luring"]
    Home --> Wrapped["Weekly Wrapped (IG Story 9:16 PNG & WA)"]
    Home --> InsightsEntry["Wawasan Belajar (insights.tsx)"]

    Tasks --> Views["Switcher Tampilan: List / Board Kanban / Table"]
    Tasks --> AutoInput["Auto-Input Chat WA & Foto OCR (SmartImportModal)"]
    Tasks --> ClassShare["Bagikan & Live Class Board (/kelas/[code])"]
    Tasks --> TaskDetail["Detail & Workspace Tugas (task/[id].tsx)"]

    TaskDetail --> NoteBlocks["Block Notes & Checklist + Slash Commands"]
    TaskDetail --> Copilot["Study Copilot Bar (Outline, Estimate, Strategy)"]
    TaskDetail --> Subtasks["Subtugas 1 Tingkat & Kalibrasi Estimasi"]

    Time --> TimeForm["Form Rentang Belajar & Aktivitas (time/form.tsx)"]
    Time --> IcsImport["Impor Kalender .ics (time/import.tsx)"]

    Schedule --> Preview["Pratinjau Jadwal 14 Hari (schedule/preview.tsx)"]
    Schedule --> Visualizer["Visualisasi Linimasa 14 Hari & Pin Foto"]
    Schedule --> Gallery["Galeri Dokumentasi Foto Sesi (gallery.tsx)"]
    Schedule --> Recovery["Zero-Guilt Reschedule & Ekspor .ics / Google Calendar"]
    Schedule --> SessionDetail["Detail Sesi & Studio Fokus (session/[id].tsx)"]

    Preview --> Reasons["Alasan Defisit (reasons.tsx)"]
    Reasons --> TryAdd["Simulasi Tambah Waktu (try-add-time.tsx)"]
    Reasons --> Suggest["Saran Slot Otomatis (suggest-time.tsx)"]
    Reasons --> Prioritize["Simulasi Prioritas (try-prioritize.tsx)"]

    SessionDetail --> Timer["Timer Fokus Pomodoro + Suara Ambient"]
    SessionDetail --> Handoff["Konteks Tugas, Handoff Note & Foto Sesi"]

    Auth --> Account["Akun & Preferensi (account.tsx)"]
    Account --> LocalNotif["Pengingat Lokal + Quiet Hours & Email Reminder"]
    Account --> WhatsApp["Pengingat & Bot WhatsApp (whatsapp.tsx)"]
```

---

## 2. Pemetaan Lengkap Rute & Komponen (`expo-app/`)

### A. Rute & Layar Utama (`expo-app/app/`)
| Area | Rute / File | Fungsi Utama |
| :--- | :--- | :--- |
| **Landing & Onboarding** | `app/welcome.tsx`, `app/setup.tsx`, `app/index.tsx` | Landing page web editorial, carousel swipeable mobile, dan Quick-Start 30 detik. |
| **Autentikasi & Legal** | `app/login.tsx`, `app/auth/callback.tsx`, `app/privacy.tsx`, `app/terms.tsx` | Login Google OAuth / Email / Demo lokal, jembatan deep-link OAuth web-ke-Expo Go, serta halaman kebijakan privasi & ketentuan layanan. |
| **Navigasi & Pencarian** | `app/(tabs)/_layout.tsx`, `src/components/QuickSearchModal.tsx` | Shell 4 tab dengan *floating pill dock* + FAB mobile, tata letak web terpisah, dan modal **Quick Search (`Ctrl+K`)**. |
| **Ringkasan** | `app/(tabs)/home.tsx` | Sesi berikutnya, tenggat terdekat, *Crunch Index*, sinkronisasi draf progres luring, akses **Weekly Wrapped**, dan **Wawasan Belajar**. |
| **Tugas** | `app/(tabs)/tasks.tsx` | Pengelompokan tugas, filter/pencarian, switcher **List / Board (Kanban) / Table**, 1-click course task templates, **Auto-Input (WA/OCR)**, dan **Bagikan Tugas Kelas**. |
| **Workspace Tugas** | `app/task/[id].tsx` | Form & detail tugas, **Block Notes & Checklist** dengan *slash commands* (`TaskNoteWorkspace.tsx`), **Study Copilot Bar** (*Outline*, *Estimate*, *Strategy*), subtugas, dan kalibrasi estimasi. |
| **Waktu & Impor `.ics`** | `app/(tabs)/time.tsx`, `app/time/form.tsx`, `app/time/import.tsx` | Rentang belajar mingguan/khusus, hari istirahat, kegiatan tetap/blokir, dan impor satu arah file `.ics`. |
| **Jadwal & Simulasi** | `app/(tabs)/schedule.tsx`, `app/schedule/{preview,reasons,try-add-time,suggest-time,try-prioritize}.tsx` | Visualisasi linimasa 14 hari dengan pin foto sesi, ringkasan mingguan, *Zero-Guilt Reschedule*, ekspor `.ics` / Google Calendar, pratinjau atomik, serta 3 alat simulasi kapasitas & prioritas. |
| **Detail Sesi & Galeri** | `app/session/[id].tsx`, `app/gallery.tsx` | Studio Fokus Pomodoro + suara ambient (`ambientSoundEngine.ts`), *handoff note*, draf progres luring, unggah foto dokumentasi per sesi (`SessionPhotoSection.tsx`), dan galeri foto jadwal (`PhotoLightboxModal.tsx`). |
| **Wawasan & Wrapped** | `app/insights.tsx`, `src/components/WeeklyWrappedModal.tsx` | Refleksi belajar 14 hari (*Reality Factor*, distribusi jam per matkul, konsistensi) dan kartu **Weekly Wrapped** ekspor **IG Story (9:16 PNG)** & WA. |
| **Papan Tugas Kelas** | `app/kelas/[code].tsx`, `src/components/ClassTaskShareSheet.tsx` | Tautan tugas kelas publik real-time berbasis **Supabase Realtime** (`/kelas/[code]`) dan impor tugas sekelas sekali klik. |
| **Akun & Integrasi** | `app/account.tsx`, `app/whatsapp.tsx` | Pengaturan tema terang/gelap, pengingat lokal kustom + *Quiet Hours*, pengingat Email (Brevo), dan tautan nomor Bot WhatsApp. |

### B. Mesin Penjadwalan & Logika Domain (`expo-app/src/planner/`)
| Modul | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Model & Waktu WIB** | `models.ts`, `time.ts`, `intervals.ts` | Tipe domain ketat, kalkulasi zona waktu Asia/Jakarta (WIB), dan aljabar interval setengah-terbuka `[start, end)`. |
| **Mesin Jadwal 14 Hari** | `schedule.ts`, `scheduleVisualizer.ts`, `weeklySummary.ts` | `buildPreview` deterministik (prioritas tenggat, anti-fragmentasi `FocusMode`, *Smart Pacing*), agregasi linimasa 14 hari, dan ringkasan mingguan. |
| **Simulasi & Reschedule** | `capacitySimulation.ts`, `timeSuggestions.ts`, `prioritySimulation.ts`, `freeSlotPredictor.ts`, `zeroGuiltReschedule.ts` | Evaluasi tambah slot, saran 3 slot terbaik, simulasi prioritas sementara, prediksi slot kosong, dan penjadwalan ulang sesi terlewat. |
| **Study Copilot & Notes** | `studyCopilot.ts`, `noteBlocks.ts`, `subtaskBreakdown.ts`, `quickSetup.ts` | Deteksi arketipe tugas (*coding*, *paper*, *presentation*, *exam*, dll.), generator outline/estimasi/strategi, serialisasi block notes + *slash commands*, pemecahan subtugas, dan preset template matkul. |
| **Analitik & Wrapped** | `studyInsights.ts`, `crunchIndex.ts`, `estimationCalibration.ts`, `weeklyWrapped.ts` | Indeks beban tenggat, *Reality Factor* per mata kuliah, refleksi 14 hari, dan statistik + persona **Weekly Wrapped**. |
| **Auto-Input & Kelas** | `announcementParser.ts`, `classTaskShare.ts`, `icsImport.ts`, `icsExport.ts` | Parser teks pengumuman WA/OCR ke daftar tugas terstruktur, kode/tautan berbagi tugas kelas, serta parser & generator RFC 5545 `.ics`. |

### C. Layanan Data, Storage & Integrasi (`expo-app/src/data/`)
- **Supabase Cloud & Realtime**: `supabaseClient.ts`, `plannerApi.ts` (RPC atomik ber-revisi), `classBoardApi.ts` (CRUD + langganan Supabase Realtime `/kelas/[code]`), `sessionDocumentationApi.ts` (metadata + signed URL bucket privat `session-docs`).
- **OCR, Ekspor & Kalender**: `announcementOcr.ts`, `photoPicker.ts`, `wrappedImageExporter.ts` (render & ekspor 9:16 PNG), `icsFileIo.ts`, `googleCalendarSync.ts`.
- **Notifikasi & Pesan**: `whatsappApi.ts`, `emailReminderApi.ts`, `localReminderService.ts`, `platformNotifications.ts`.
- **Offline & Penyimpanan Aman**: `cache.ts`, `platformCache{.web,}.ts`, `platformStorage{.web,}.ts`, `secureKv.ts`, `offlineProgressDraftStorage.ts`, `sessionTimerService.ts`.

---

## 3. Backend Supabase (`supabase/`)

### Migrasi Database (`supabase/migrations/001`–`012`)
- `001`–`003`: Tabel inti (`planner_state`, `tasks`, `time_windows`, `activities`, `sessions`), RLS ketat `auth.uid() = user_id`, dan RPC transaksional `SECURITY DEFINER` dengan `expected_revision`.
- `004`–`006`: Pengaturan & log pengingat WhatsApp, tabel `subtasks`, serta kolom ramah mahasiswa (`focus_mode`, `notes`, `reference_url`, `handoff_note`, `measured_focus_minutes`).
- `007`–`010`: Pengingat Email otomatis, penjadwalan `pg_cron`, dukungan penutupan sesi lebih awal, dan `pg_cron` Morning Brief 07:00 WIB.
- `011_session_documentation.sql`: Tabel `session_photos` (RLS pemilik) dan bucket Storage privat `session-docs` (batas 5 MB, JPEG/PNG/WebP/HEIC/HEIF).
- `012_live_class_boards.sql`: Tabel `class_boards` (baca publik via kode, kelola pemilik), RPC `increment_class_board_member`, dan publikasi `supabase_realtime`.

### Edge Functions (`supabase/functions/`)
- `whatsapp-bot`: Webhook pesan masuk OpenWA & parser perintah (`/menu`, `/tugas`, `/besok`, `/terlewat`, `/semua`, `/cari`, `/jadwal`, `/ringkasan`, `/tambah`, `/selesai`).
- `whatsapp-settings`: Verifikasi nomor WhatsApp & preferensi pengingat pengguna.
- `send-task-reminders`: Pengiriman pengingat tenggat & sesi via Email (Brevo) dan WhatsApp.
- `send-morning-brief`: Pengiriman ringkasan agenda pagi harian pukul 07:00 WIB.
