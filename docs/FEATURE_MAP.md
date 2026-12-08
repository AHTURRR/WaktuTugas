# Pemetaan Fitur & Arsitektur WaktuTugas (v2.0)

Dokumen ini memetakan seluruh fitur, layar antarmuka, mesin penjadwalan deterministik, modul *novelty*, pembaruan berbasis kebutuhan manusia (**v2.0: F1–F8**), dan layanan backend pada proyek **WaktuTugas** (Flutter + Supabase).

---

## 1. Diagram Alur & Arsitektur Fitur

```mermaid
flowchart TD
    Auth["Auth & Akun (Login / Demo / Supabase Auth)"] --> Shell["Shell 4 Tab (GoRouter)"]

    Shell --> Home["Tab 1: Ringkasan (HomeScreen)"]
    Shell --> Tasks["Tab 2: Tugas (TasksScreen)"]
    Shell --> Time["Tab 3: Waktu (TimeScreen)"]
    Shell --> Schedule["Tab 4: Jadwal (ScheduleScreen)"]

    Home --> Onboarding["Panduan Awal 3 Langkah (OnboardingStorage)"]
    Home --> Crunch["Peringatan Dini Beban Tenggat (CrunchIndex)"]
    Home --> DraftSync["Sinkronisasi Draf Progres Luring (F8)"]
    Home --> InsightsEntry["Wawasan Belajar (F7)"]
    Home --> NextSession["Sesi Berikutnya & Tenggat Terdekat"]

    Tasks --> FilterSearch["Cari, Filter Matkul/Fokus & Duplikasi +7 Hari (F5)"]
    Tasks --> TaskForm["Detail & Form Tugas (TaskFormScreen)"]
    TaskForm --> Subtasks["Subtugas 1 Tingkat (005_subtasks.sql)"]
    TaskForm --> ContextRef["Catatan & Tautan Referensi (F1 / 006)"]
    TaskForm --> Calibration["Kalibrasi Bias Estimasi Pribadi"]
    TaskForm --> FocusMode["Jenis Fokus Anti-Fragmentasi (deep / light / standard)"]

    Time --> TimeForm["Form Rentang Belajar & Aktivitas (TimeFormScreen)"]
    Time --> RestDay["Mode Hari Istirahat 1 Ketukan & Salin Pola Hari (F2)"]
    Time --> IcsImport["Impor Kalender .ics Satu Arah (CalendarImportScreen)"]

    Schedule --> Pacing["Jeda Istirahat Sehat / Smart Pacing (F3)"]
    Schedule --> IcsExport["Ekspor Jadwal Terkonfirmasi .ics (F4)"]
    Schedule --> Insights["Wawasan & Refleksi Belajar (F7: StudyInsightsScreen)"]
    Schedule --> Visualizer["Visualisasi Linimasa 14 Hari (ScheduleVisualizerCard)"]
    Schedule --> Weekly["Ringkasan Minggu Ini Senin-Minggu WIB (WeeklySummaryCard)"]
    Schedule --> Recovery["Pulihkan Rencana Sesi Terlewat"]
    Schedule --> Preview["Pratinjau Jadwal 14 Hari (PreviewScreen)"]
    Schedule --> SessionDetail["Detail Sesi & Progres (SessionScreen)"]

    Preview --> Reasons["Alasan Kekurangan Kapasitas (ReasonsScreen)"]
    Reasons --> TryAdd["Simulasi Coba Tambah Waktu (TryAddTimeScreen)"]
    Reasons --> Suggest["Cari Saran Waktu Otomatis (SuggestTimeScreen)"]
    Reasons --> Prioritize["Simulasi Prioritas Sementara (TryPrioritizeTaskScreen)"]

    SessionDetail --> Timer["Timer Fokus Irama: Bebas / 25-5 / 50-10 & Luring (F3 & F8)"]
    SessionDetail --> Handoff["Konteks Tugas & Handoff Note Pasca-Sesi (F1)"]
    SessionDetail --> MicroCommit["Kontrak Fokus Subtugas & Draf Progres Luring (F8)"]

    Auth --> Account["Akun Anda (AccountScreen)"]
    Account --> LocalNotif["Pengingat Lokal Kustom 5/15/30/60 mnt + Quiet Hours (F6)"]
    Account --> WhatsApp["Pengingat WhatsApp 24 Jam Sebelum Tenggat"]
```

---

## 2. Pemetaan Lengkap Modul & File Sumber

### A. Navigasi Utama (4 Tab + Akun + Wawasan)
| Area | Layar / Widget | File Sumber | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| **Ringkasan** | `HomeScreen` | `lib/features/home/home_screen.dart` | Sesi berikutnya, tenggat terdekat, tugas terlambat, **Panduan Awal 3 Langkah**, **Peringatan Dini Indeks Beban Tenggat (`CrunchWarningCard`)**, banner **Kirim Draf Progres Luring (F8)**, dan akses **Wawasan Belajar (F7)**. |
| **Tugas** | `TasksScreen` | `lib/features/tasks/tasks_screen.dart` | Pengelompokan tugas (*Terlambat*, *Hari ini*, *Mendatang*, *Selesai*), **Pencarian & Filter Mata Kuliah/Jenis Fokus**, **Duplikasi Tugas +7 Hari (F5)**, progres subtugas, dan hapus dengan konfirmasi. |
| **Detail Tugas** | `TaskFormScreen` | `lib/features/tasks/task_form_screen.dart` | Tambah/ubah tugas, **Catatan & Tautan Referensi + Salin Tautan (F1)**, **Subtugas 1 tingkat**, **Saran Kalibrasi Estimasi Pribadi**, dan pemilih **Jenis Fokus (`FocusMode`)** tersinkron ke cloud. |
| **Waktu** | `TimeScreen`, `TimeFormScreen` | `lib/features/time/time_screen.dart` | Rentang belajar mingguan/tanggal khusus, **Salin Pola Hari**, **Mode Hari Istirahat 1 Ketukan (F2)**, kegiatan tetap/penutupan, dan waktu bersih 14 hari. |
| **Impor `.ics`** | `CalendarImportScreen` | `lib/features/time/calendar_import_screen.dart` | Impor satu arah file `.ics` ke waktu terblokir WIB, konversi zona waktu, deteksi duplikat, alasan item dilewati, dan hasil simpan per item. |
| **Jadwal** | `ScheduleScreen` | `lib/features/schedule/schedule_screen.dart` | Pemilih **Jeda Istirahat Sehat (`PacingConfig`, F3)**, **Ekspor Jadwal `.ics` (F4)**, tautan **Wawasan Belajar (F7)**, **Visualisasi Linimasa 14 Hari**, kartu **Minggu ini (WIB)**, kartu **Pulihkan rencana sesi terlewat**, dan daftar sesi terkonfirmasi. |
| **Wawasan Belajar** | `StudyInsightsScreen` | `lib/features/schedule/study_insights_screen.dart` | **Refleksi Belajar Pribadi (F7)**: tingkat penyelesaian, hari aktif 14 hari (tanpa hukuman *streak*), distribusi jam fokus per mata kuliah, dan akurasi estimasi (*Reality Factor*). |
| **Pratinjau & Simulasi** | `PreviewScreen`, `ReasonsScreen`, `TryAddTimeScreen`, `SuggestTimeScreen`, `TryPrioritizeTaskScreen` | `lib/features/schedule/` | Visualisasi & konfirmasi pratinjau atomik, analisis kekurangan kapasitas, simulasi tambah slot, saran 3 slot otomatis, dan simulasi prioritas sementara. |
| **Detail Sesi** | `SessionScreen` | `lib/features/schedule/session_screen.dart` | **Kartu Konteks & Titik Lanjut (`handoff_note`, F1)**, **Timer Fokus Irama (Bebas / 25-5 / 50-10, F3)**, **Kontrak fokus subtugas**, pencatatan progres + *handoff note*, serta **Timer Luring & Simpan/Kirim Draf Progres Luring (F8)**. |
| **Akun & Notifikasi** | `LoginScreen`, `AccountScreen`, `WhatsAppScreen` | `lib/features/auth/` | Autentikasi Supabase, tema terang/gelap, **Pengingat Sesi Lokal Kustom (5/15/30/60 mnt) + Jam Tenang / Quiet Hours (F6)**, dan **Pengingat WhatsApp** terpisah. |

### B. Mesin Penjadwalan & Logika Domain (`lib/planner/`)
| Modul | File | Tanggung Jawab |
| :--- | :--- | :--- |
| **Model Inti** | `lib/planner/models.dart` | `Task` (+ `notes`, `referenceUrl`, `focusMode`), `Subtask`, `FocusMode`, `TimeWindow`, `Activity`, `PlannerSession` (+ `handoffNote`, `measuredFocusMinutes`), `PlannerSnapshot`, `SchedulePreview`. |
| **Aljabar Interval** | `lib/planner/intervals.dart` | Penggabungan waktu luang dan pengurangan waktu sibuk/penutupan secara setengah-terbuka `[start, end)`. |
| **Mesin Jadwal** | `lib/planner/schedule.dart` | `expandWindows` & `buildPreview` (14 hari WIB, prioritas tenggat, anti-fragmentasi `FocusMode.deep`, `prioritizedTaskId`, dan **Smart Pacing `PacingConfig`**). |
| **Ekspor `.ics`** | `lib/planner/ics_export.dart` | Ekspor sesi `planned` mendatang ke iCalendar RFC 5545 dengan pelipatan baris 75 oktet UTF-8. |
| **Wawasan Belajar** | `lib/planner/study_insights.dart` | Agregasi konsistensi 14 hari, distribusi jam per mata kuliah, tingkat penyelesaian, dan *Reality Factor*. |
| **Visualisasi 14 Hari** | `lib/planner/schedule_visualizer.dart` | Agregasi kapasitas harian, sesi, waktu luang bersih, dan tenggat untuk `ScheduleVisualizerCard`. |
| **Simulasi Kapasitas** | `lib/planner/capacity_simulation.dart` | Evaluasi penambahan 1 slot belajar pada salinan data beserta dampaknya ke tugas lain. |
| **Saran Waktu** | `lib/planner/time_suggestions.dart` | Pencarian hingga 3 slot terbaik di dalam preferensi jam pengguna. |
| **Simulasi Prioritas** | `lib/planner/priority_simulation.dart` | Perbandingan sementara jadwal biasa vs prioritas satu tugas tanpa mengubah data tersimpan. |
| **Kalibrasi Estimasi** | `lib/planner/estimation_calibration.dart` | Perhitungan *Reality Factor* per mata kuliah dari durasi fokus (lokal maupun `measured_focus_minutes` cloud) vs pengurangan sisa estimasi. |
| **Indeks Beban Tenggat** | `lib/planner/crunch_index.dart` | Analisis kepadatan kapasitas kumulatif (`safe`, `elevated`, `critical`, `deficit`) sebelum setiap tenggat. |
| **Parser `.ics`** | `lib/planner/ics_import.dart` | Parser RFC 5545 ke segmen waktu terblokir WIB dengan deteksi duplikat dan item dilewati. |
| **Ringkasan Mingguan** | `lib/planner/weekly_summary.dart` | Perhitungan durasi terjadwal & status sesi batas Senin–Minggu WIB. |

### C. Penyimpanan, Layanan Perangkat & Backend (`lib/data/` & `supabase/`)
- **Supabase Cloud (`001`–`006`)**: Skema `planner_state`, `tasks` (+ `focus_mode`, `notes`, `reference_url`), `subtasks`, `time_windows`, `activities`, `sessions` (+ `handoff_note`, `measured_focus_minutes`), `whatsapp_settings`, RLS `auth.uid() = user_id`, dan RPC transaksional ber-revisi.
- **Lokal & Offline**: `LocalCache` (SQLite per akun), `SecureLocalStorage` (sesi Auth), `SecureOnboardingStorage`, `LocalSessionReminderService` (lead-time kustom + Quiet Hours), `SessionTimerService` (timer berbasis cap waktu + irama Pomodoro 25/5 & 50/10), `SecureFocusHistoryStorage`, `SecureOfflineProgressDraftStorage` (draf progres luring terisolasi per akun), dan `SecurePacingPreferenceStorage`.
