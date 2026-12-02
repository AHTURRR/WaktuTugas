# WaktuTugas — Studio Fokus 2.0 (Mobile & Website Design System)

Acuan desain terpadu untuk **WaktuTugas Mobile (Expo Android/iOS)** dan **WaktuTugas Web (Desktop App Workspace + Product Website)**. Dokumen ini menyatukan identitas visual Mode Terang dan Mode Gelap yang sebelumnya terpecah (biru di terang, hijau di gelap) menjadi satu bahasa visual yang kohesif, hangat, taktil, dan fungsional.

---

## 1. Visual Thesis & Identitas

- **Visual Thesis**: Planner akademik bergaya editorial kertas hangat (warm archival ivory) dengan panel fokus hijau pinus pekat, aksen lime elektrik untuk aksi utama, dan angka monospace tabular untuk presisi waktu WIB.
- **Content Plan (App Shell)**: Utilitas langsung tanpa marketing fluff: Orientasi instan (sesi berikutnya & sisa beban hari ini) -> Status nyata (Crunch Index, kapasitas bersih 14 hari, tenggat) -> Aksi satu ketukan (mulai timer fokus, susun pratinjau jadwal, catat progres).
- **Interaction Thesis**: Umpan balik taktil presisi (`scale 0.98`, 120ms ease-out) pada tombol dan kartu utama; indikator kapsul lime pada navigasi aktif; perpindahan tab cepat tanpa animasi yang memperlambat penggunaan harian.

---

## 2. Sistem Warna (Light & Dark Mode Harmonis)

Seluruh pasangan teks memenuhi kontras WCAG AA (minimal 4.5:1 untuk teks isi, 3:1 untuk batas kontrol). **Aturan keras**: warna `accent` (Lime `#D4F07D`) selalu memakai teks `onAccent` (Pinus Gelap `#112C23`), tidak pernah teks putih.

| Peran Token | Light Mode (Warm Paper) | Dark Mode (Obsidian Moss) | Kegunaan |
| :--- | :--- | :--- | :--- |
| `canvas` | `#F6F3EB` | `#0B120F` | Latar utama halaman |
| `surface` | `#FFFDF9` | `#131E19` | Kartu isi (`PaperCard`), input, modal |
| `surfaceMuted` | `#EBE7DC` | `#1C2A24` | Permukaan sekunder, badge netral, track progress |
| `panel` | `#14352B` | `#193229` | `FocusPanel`, floating mobile dock, sidebar aktif |
| `onPanel` | `#F1F5EA` | `#EFF4EA` | Teks utama di atas `panel` |
| `primary` | `#1D4F3E` | `#9AD4B4` | Tombol utama, chip aktif, tautan |
| `onPrimary` | `#FFFDF9` | `#0E241A` | Teks di atas `primary` |
| `primarySoft` | `#E4EFE6` | `#1F382D` | Latar blok jam, sorotan lembut, callout |
| `onPrimarySoft` | `#153A2D` | `#CBEAD6` | Teks di atas `primarySoft` |
| `accent` | `#D4F07D` | `#D4F07D` | CTA dominan di atas `panel`, indikator tab aktif |
| `onAccent` | `#112C23` | `#112C23` | Teks di atas `accent` |
| `ink` | `#162620` | `#EFF4EC` | Teks judul & isi utama |
| `inkSecondary` | `#465850` | `#B8C7BE` | Teks deskripsi & metadata |
| `inkMuted` | `#667870` | `#8EA397` | Placeholder & label pasif |
| `border` | `#E0DBD0` | `#263830` | Garis pemisah tipis |
| `outline` | `#74857C` | `#5B7366` | Batas input & tombol sekunder |
| `successBg` / `successInk` | `#DCFCE7` / `#14532D` | `#153322` / `#9EE6B8` | Jadwal terkonfirmasi, tugas selesai |
| `warningBg` / `warningInk` | `#FEF3C7` / `#92400E` | `#3A2912` / `#F7D186` | Perlu ditinjau, beban padat |
| `dangerBg` / `dangerInk` | `#FEE4E0` / `#B42318` | `#441E1A` / `#FFB8B0` | Terlambat, crunch kritis, hapus |
| `infoBg` / `infoInk` | `#E1F1FA` / `#164E63` | `#16303D` / `#A8DCF6` | Info WIB, sinkronisasi, saran |

---

## 3. Tipografi & Skala

- **Display & UI Sans**: `PlusJakartaSans` (aset lokal Expo) pada mobile, dipadukan dengan `Bricolage Grotesque` (editorial display) + `Plus Jakarta Sans` (body) pada Web Showcase untuk karakter akademik modern yang tegas.
- **Angka & Waktu WIB**: `IBMPlexMono-Medium` (`font-variant-numeric: tabular-nums`) wajib untuk semua jam (`19:00–20:30 WIB`), durasi (`90m`), hitung mundur Pomodoro, dan tanggal horizon 14 hari.
- **Tracking Display**: `-0.025em` pada ukuran `>= 28px`, `-0.015em` pada `20–26px`, normal pada body.

---

## 4. Arsitektur Mobile Redesign (`expo-app`)

1. **Floating Pine Pill Dock**: Menggantikan bottom tab bar standar yang datar dengan dock mengambang berwarna pinus gelap (`#14352B`), radius `28`, dengan kapsul aktif berwarna lime (`#D4F07D`) dan ikon + label kontras tinggi.
2. **FocusPanel 2.0**: Dilengkapi badge status eyebrow dengan titik indikator hidup, hierarki judul besar yang bersih, pill metadata waktu monospace, dan tombol CTA lime taktil.
3. **KPI Metric Strip (Home)**: 3 metrik ringkas di bawah FocusPanel (Tugas Aktif, Sisa Beban, Sesi Hari Ini) dalam grid sejajar dengan angka monospace.
4. **Timeline Session Cards**: Blok jam di kiri dengan latar `primarySoft` + durasi monospace, judul tugas & mata kuliah di kanan, serta badge status yang tidak terpotong.
5. **Tactile Press Feedback**: Semua tombol dan kartu interaktif memiliki respons tekan `scale(0.985)` dan perubahan warna permukaan yang jelas.

---

## 5. Arsitektur Website Version (UI/UX Blueprint)

### A. WaktuTugas Web App (Desktop Workspace `>= 960px`)
- **Adaptive App Shell**:
  - **Left Navigation Rail (`248px`)**: Identitas WaktuTugas, tombol cepat `+ Tugas Baru`, 4 navigasi utama (`Ringkasan`, `Tugas`, `Waktu`, `Jadwal`), tautan sekunder (`Wawasan`, `Pengingat WA`, `Akun`), indikator mode Demo/Cloud + jam WIB langsung, serta tombol cepat Light/Dark.
  - **Main Content Area**: Lebar fluida hingga `1160px` (tidak lagi terkunci 560px di tengah layar besar), menggunakan grid 2 kolom asimetris (65% utama / 35% panel konteks kanan).
- **Pemetaan Layar Mobile -> Desktop Web**:
  - **Ringkasan**: Kiri = FocusPanel hero + Agenda Hari Ini (timeline); Kanan = KPI Bento + Peringatan Crunch Index + Tenggat Terdekat + Ringkasan 14 Hari.
  - **Tugas**: Baris filter horizontal + toggle tampilan List / Papan (Terlambat, Hari Ini, Mendatang, Selesai) + detail subtugas cepat.
  - **Waktu**: Kiri = Kapasitas Bersih 14 Hari + Daftar Slot Bersih; Kanan = Pola Mingguan, Kegiatan Rutin, Aksi Cepat (Hari Istirahat, Impor `.ics`).
  - **Jadwal**: Kalender/Timeline 14 Hari multi-kolom dengan perbandingan Pratinjau vs Terkonfirmasi + kontrol Smart Pacing (`60/10`, `90/15`) + Ekspor `.ics`.
  - **Sesi Fokus**: Mode Zen Split (kiri: ring timer Pomodoro/Fokus 50-10 besar; kanan: kontrak subtugas & handoff note).

### B. WaktuTugas Public Website (Product Landing Page)
- Dirancang untuk mahasiswa baru yang menemukan WaktuTugas di browser sebelum masuk ke Web App atau mengunduh APK Android:
  - **Editorial Asymmetric Hero**: Headline kuat tentang ketenangan mengatur minggu kuliah + pratinjau interaktif kartu jadwal WIB nyata (bukan ilustrasi generik).
  - **Problem -> Engine Strip**: Bagaimana mesin 14 hari WIB menghitung kapasitas bersih (Rentang Belajar - Kuliah/Kegiatan - Hari Istirahat).
  - **Cross-Platform Showcase**: Sinkronisasi mulus antara Mobile App (timer & pengingat cepat) dan Web Workspace (perencanaan 14 hari & impor `.ics`).
  - **Feature Deep-Dive Bento**: Smart Pacing, Pengingat WhatsApp, Kalibrasi Reality Factor, dan Offline-First SQLite.

---

## 6. Interactive Prototype & Verifikasi

Buka `docs/design/waktutugas-redesign-showcase.html` di browser untuk menjelajahi secara interaktif:
1. **Mobile App Redesign** (frame ponsel interaktif, 5 layar, Light/Dark mode, timer fokus berjalan).
2. **Website App Workspace** (aplikasi web desktop penuh dengan sidebar, perpindahan 5 menu, Light/Dark mode).
3. **Website Landing Page** (halaman web produk lengkap dengan demo interaktif).
4. **Design System Tokens** (palet, kontras, tipografi, dan pemetaan responsif).
