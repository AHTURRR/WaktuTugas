# Design System & UI Specification (`design.md`)

Dokumen ini menjadi *single source of truth* untuk arah visual, design tokens, komponen, dan pola tata letak antarmuka berdasarkan referensi desain **Spendly** (clean organic fintech aesthetic).

---

## 1. Arah Visual & Prinsip Desain (Design Philosophy)

- **Gaya Utama**: *Clean Organic Fintech* — memadukan permukaan putih yang bersih dan lapang dengan aksen gradien alam (hijau daun ke biru laut) serta tipografi *ink-navy* yang tegas.
- **Kesan & Emosi**: Segar, tepercaya, ringan, modern, dan mudah dipahami dalam sekali pandang (*glanceable*).
- **Hierarki Informasi**:
  - Angka metrik utama (KPI saldo/pengeluaran) dan judul layar menggunakan bobot tebal (`Bold`/`ExtraBold`) dengan warna gelap kontras tinggi.
  - Konten pendukung dan metadata menggunakan abu-abu netral yang lembut agar tidak bersaing dengan data utama.
  - Warna cerah hanya digunakan untuk CTA utama, status aktif, grafik, dan pengodean kategori.

---

## 2. Palet Warna (Color Tokens)

### A. Warna Merek & Aksi (Brand & Interactive)
| Token | Hex | Penggunaan |
| :--- | :--- | :--- |
| `color.brand.primary` | `#38B84E` | CTA utama (`Get Started`, `Edit`, `Download App`), tombol Scan FAB, pill filter aktif (`Month`), indikator teks positif |
| `color.brand.primaryHover` | `#2DA341` | State hover/pressed untuk CTA utama |
| `color.brand.gradientStart` | `#5CE65C` | Awal gradien organik (hijau lime cerah) |
| `color.brand.gradientMid` | `#17B8B0` | Tengah gradien organik (teal / cyan) |
| `color.brand.gradientEnd` | `#0F62C9` | Akhir gradien organik (biru kobalt) |
| `color.brand.navy` | `#0B1B34` | Pill tab aktif (`Categories` / `Merchants`, filter `All`), latar ikon aplikasi versi gelap, teks utama |

> **Gradien Utama (`gradient.brand.organic`)**:
> `linear-gradient(135deg, #5CE65C 0%, #22C55E 30%, #17B8B0 65%, #0F62C9 100%)`
> Digunakan pada logo, gelombang dekoratif dashboard (*hero wave*), dan batang grafik (*bar chart*) di halaman Analytics.

### B. Permukaan & Netral (Surfaces & Neutrals)
| Token | Hex | Penggunaan |
| :--- | :--- | :--- |
| `color.bg.canvas` | `#FFFFFF` | Latar belakang utama layar aplikasi |
| `color.bg.showcase` | `#F5F8FA` | Latar belakang sekunder / area pembungkus bagian |
| `color.bg.surface` | `#FFFFFF` | Kartu (*card*), bottom navigation bar, modal |
| `color.bg.muted` | `#F1F5F9` | Input pencarian (*search bar*), tombol sekunder (`Share`), chip filter tidak aktif |
| `color.border.subtle` | `#EEF2F6` | Garis pemisah (*divider*) antar baris transaksi dan metadata |
| `color.border.card` | `#E2E8F0` | Border halus pada kartu/elemen terstruktur |

### C. Tipografi (Text Colors)
| Token | Hex | Penggunaan |
| :--- | :--- | :--- |
| `color.text.primary` | `#0B1B34` | Judul layar, angka KPI besar, nama merchant, nominal transaksi |
| `color.text.secondary` | `#64748B` | Subjudul, nama kategori, label tanggal, teks deskriptif |
| `color.text.tertiary` | `#94A3B8` | Placeholder input (`Search receipts...`, `Add notes...`), label sumbu grafik |
| `color.text.onPrimary` | `#FFFFFF` | Teks di atas tombol hijau atau pill navy aktif |

### D. Semantik & Kategori (Category Pastel Accents)
Setiap kategori menggunakan kombinasi **ikon solid cerah** di atas **lingkaran latar pastel lembut**:
| Kategori | Warna Ikon (`fg`) | Warna Latar Badge (`bg`) |
| :--- | :--- | :--- |
| **Shopping** | `#F59E0B` (Amber/Orange) | `#FEF3C7` |
| **Food & Drink** | `#EC4899` (Pink/Coral) atau `#0EA5E9` (Sky) | `#FCE7F3` atau `#E0F2FE` |
| **Transport** | `#3B82F6` (Blue) / `#6366F1` (Indigo) | `#EFF6FF` / `#EEF2FF` |
| **Entertainment** | `#22C55E` (Green) | `#DCFCE7` |
| **Others** | `#4F46E5` (Deep Indigo) | `#E0E7FF` |
| **Positive Trend** | `#16A34A` | `#DCFCE7` (opsional) |

---

## 3. Tipografi (Typography Scale)

- **Font Family**: Sans-serif geometris/humanis modern — rekomendasikan `Plus Jakarta Sans`, `Inter`, atau `SF Pro Display` (fallback: `system-ui, sans-serif`).
- **Tabular Numerals**: Wajib aktifkan `font-variant-numeric: tabular-nums` pada seluruh nominal uang (`$1,250`, `$190.00`) dan persentase (`32%`) agar sejajar rapi secara vertikal.

| Token | Ukuran | Berat (`Weight`) | Line Height | Letter Spacing | Penggunaan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `type.display.kpi` | `32px – 36px` | `700` (Bold) | `1.1` | `-0.02em` | Angka KPI utama (`$1,250`, `$190.00`) |
| `type.heading.screen` | `20px – 22px` | `700` (Bold) | `1.25` | `-0.01em` | Judul halaman (`Analytics`, `Receipts`) |
| `type.heading.section` | `16px` | `600` (SemiBold) | `1.3` | `0` | Header bagian (`Recent Transactions`) |
| `type.body.strong` | `14px – 15px` | `600` (SemiBold) | `1.4` | `0` | Nama merchant, nominal baris, label tombol |
| `type.body.regular` | `13px – 14px` | `400` (Regular) | `1.45` | `0` | Deskripsi onboarding, nilai metadata |
| `type.caption` | `11px – 12px` | `500` (Medium) | `1.3` | `0` | Subjudul kategori, tanggal (`Apr 12`), label kartu ringkasan |
| `type.micro` | `10px` | `500` (Medium) | `1.2` | `0.01em` | Label item bottom navigation (`Home`, `Scan`, `Analytics`) |

---

## 4. Spasi, Radius & Elevasi (Spacing, Radii & Shadows)

### Spacing Scale (Kelipatan 4px)
- **Horizontal Screen Padding**: `20px`
- **Vertical Section Gap**: `20px – 24px`
- **Card Internal Padding**: `16px` (kartu standar), `12px` (mini-card kategori)
- **List Item Gap / Row Padding**: `12px` vertikal antar baris transaksi

### Border Radius
| Token | Nilai | Penggunaan |
| :--- | :--- | :--- |
| `radius.card` | `18px – 20px` | Kartu utama, kontainer grafik, preview struk |
| `radius.miniCard` | `14px – 16px` | 4 kartu ringkasan kategori di Dashboard |
| `radius.input` | `12px – 14px` | Search bar & input field |
| `radius.pill` | `9999px` | Semua tombol utama/sekunder, segmented control, filter chip, badge |
| `radius.avatar` | `50%` | Avatar merchant, ikon kategori, tombol Scan FAB |

### Shadows (Elevasi Halus)
- `shadow.card`: `0 8px 24px rgba(11, 27, 52, 0.06)` — memberi kesan mengapung lembut di atas latar putih/gelombang.
- `shadow.fab`: `0 8px 20px rgba(56, 184, 78, 0.35)` — bayangan hijau lembut khusus untuk tombol utama **Scan** di tengah bottom bar.
- `shadow.nav`: `0 -4px 16px rgba(11, 27, 52, 0.04)` — pemisah halus bottom navigation bar.

---

## 5. Komponen Inti (Core UI Components)

1. **Primary Pill Button**:
   - Tinggi `48px – 52px`, `radius.pill`, latar `#38B84E`, teks putih `15px SemiBold`.
2. **Secondary Pill Button**:
   - Tinggi `48px`, `radius.pill`, latar `#F1F5F9` (atau putih dengan border `#E2E8F0`), teks `#0B1B34`.
3. **Segmented Pill Control**:
   - Kontainer `#F1F5F9` (`radius.pill`, padding `4px`).
   - Tab aktif: latar `#0B1B34` (untuk *Categories/Merchants*) atau `#38B84E` (untuk *Week/Month/Year*), teks `#FFFFFF`.
4. **Category Quick-Summary Mini Card (4-Column Strip)**:
   - Latar `#FFFFFF` dengan `shadow.card`, tersusun 4 kolom sejajar.
   - Isi vertikal terpusat: Badge ikon lingkaran pastel (`36px`) → Label kategori (`11px` muted) → Nominal (`13px` bold).
5. **Transaction / Receipt Row**:
   - Kiri: Lingkaran logo merchant/kategori (`40px`), diikuti teks bertumpuk (Nama Merchant `14px SemiBold` di atas, Kategori `12px` muted di bawah).
   - Kanan (rata kanan): Nominal (`14px SemiBold` tabular) di atas, Tanggal (`11px` muted) di bawah.
   - Pemisah: Garis tipis `#EEF2F6` atau jarak bersih tanpa garis berat.
6. **Bottom Navigation Bar + Center Scan FAB**:
   - 5 slot seimbang: `Home`, `Scan`, `[Center FAB]`, `Analytics`, `Account`.
   - Tombol tengah berbentuk lingkaran besar (`52px – 56px`), terangkat sedikit ke atas (`-12px`), warna `#38B84E` dengan ikon scanner putih dan `shadow.fab`.

---

## 6. Spesifikasi Per Layar (Screen Blueprints)

### 01. Onboarding
- **Header**: Logo merek terpusat di bagian atas.
- **Hero Visual**: Ilustrasi perangkat/kartu di tengah dikelilingi oleh badge ikon kategori melayang (*floating pastel circles*) dan aura gradien lembut.
- **Konten**: Judul tebal terpusat (`24px`), subjudul 2 baris (`14px` muted), indikator halaman (*pagination dots* dengan titik aktif berwarna hijau `#38B84E`).
- **Footer**: Tombol pill hijau lebar penuh (`Get Started`) + tautan teks di bawahnya (`Sign In`).

### 02. Dashboard (Home)
- **Top Bar**: Logo + nama aplikasi di kiri; ikon lonceng notifikasi dan avatar pengguna di kanan.
- **Hero KPI & Wave**: Sapaan singkat (`Good Morning!`), angka pengeluaran utama (`$1,250`), label periode, dan indikator tren positif hijau (`↑ 12% from last month`). Di bawahnya terdapat latar gelombang organik gradien hijau-ke-biru yang menjadi alas bagi **4 kartu ringkasan kategori** yang mengapung.
- **Recent Transactions**: Header `Recent Transactions` dengan aksi `See all` berwarna hijau, diikuti daftar 3–5 transaksi terbaru.

### 03. Receipt Detail
- **Top Bar**: Tombol kembali (`←`) di kiri, ikon hapus (`Trash`) di kanan.
- **Header Detail**: Logo merchant besar (`64px` lingkaran), nama merchant, kategori, nominal besar (`$190.00`), serta tanggal & jam (`12 Apr 2024, 14:32`).
- **Metadata Key-Value**: Daftar baris bersih (`Payment Method` dengan ikon kartu, `Category` dengan badge warna, `Merchant`, `Receipt ID`, `Notes`).
- **Lampiran & Aksi**: Thumbnail pratinjau struk di bagian bawah, diikuti 2 tombol pill sejajar: `Share` (sekunder) dan `Edit` (primer hijau).

### 04. Analytics
- **Top Bar**: Judul `Analytics` di kiri, ikon pengaturan (`Settings`) di kanan.
- **Baris Filter**: Dropdown periode (`April 2024 ▾`) di kiri; segmented pill (`Week` | `Month` | `Year`) di kanan.
- **Grafik Batang (Bar Chart)**: Sumbu Y nominal (`$0 – $400`), sumbu X periode (`W1 – W4`), batang dengan sudut atas membulat (`rounded-t-lg`) menggunakan gradien vertikal hijau-teal-biru.
- **Breakdown List**: Segmented tab lebar penuh (`Categories` | `Merchants`) dengan tab aktif berwarna `#0B1B34`, diikuti daftar kategori lengkap dengan ikon pastel, persentase (`32%`), dan nominal.

### 05. Receipt List
- **Top Bar**: Judul `Receipts` di kiri, tombol tambah (`+`) di kanan.
- **Search & Filter**: Search bar pill (`Search receipts...`) di atas deretan chip filter horizontal (`All` aktif `#0B1B34`, `Shopping`, `Food`, `Transport`).
- **Daftar**: Daftar seluruh struk menggunakan pola *Transaction Row* yang konsisten.

### 06. Scan Receipt (Camera Mode)
- **Canvas**: Full-bleed dark viewfinder (`#111111`).
- **Overlay Atas**: Tombol tutup (`✕`), pill indikator `Auto Capture` di tengah, dan tombol aksi (`+`) di kanan.
- **Panduan Bingkai**: Sudut-sudut pemandu (*corner brackets*) tipis di tengah layar untuk memosisikan struk fisik.
- **Kontrol Kamera Bawah**: Pemilih galeri di kiri, tombol shutter lingkaran putih ganda (`68px`) di tengah, dan toggle flash (`⚡`) di kanan.
