# Progress Pengembangan Website Band Deportivo

Dokumen ini mencatat rencana pengembangan, status pengerjaan, dan log perubahan project **deportipop** (penambahan CMS/Admin berbasis Supabase + deployment ke Netlify).

---

## Ringkasan Arsitektur
- **Frontend Pengunjung:** `index.html` + `assets/css/` (`style.css`, `grain.css`) + `assets/js/` (`script.js`, `supabase-config.js`)
- **Halaman Admin:** `admin/index.html` + `assets/css/admin.css` + `assets/js/admin.js`
- **Aset Visual & Audio:** `assets/img/` (gambar & favicon) dan `audio/`
- **Database, Auth & Storage:** Supabase (PostgreSQL + RLS + Storage bucket `media`)
- **Hosting / Deployment:** Netlify (terhubung otomatis ke repository GitHub)

---

## Roadmap Pengerjaan

### Fase 1 — Setup Supabase (Database, Storage & Keamanan)
- [x] Siapkan skema SQL tabel `releases`, `tracks`, `shows`, `shop_items`, aturan RLS, bucket Storage `media`, dan seed data awal (`supabase/schema.sql`)
- [x] Siapkan template konfigurasi client Supabase untuk frontend (`js/supabase-config.js`)
- [x] Buat project baru di Supabase Dashboard (region Singapore)
- [x] Jalankan isi `supabase/schema.sql` di Supabase **SQL Editor**
- [x] Matikan pendaftaran publik (*Allow new users to sign up* = OFF) dan pastikan 1 akun Admin sudah dibuat di **Authentication -> Users**
- [x] Salin **Project URL** dan **Publishable / anon key** ke `js/supabase-config.js`

### Fase 2 — Halaman Admin (`admin/`)
- [x] Buat struktur folder `admin/` (`admin/index.html`, `admin/admin.css`, `admin/admin.js`)
- [x] Buat fitur login & logout Admin menggunakan Supabase Auth
- [x] Buat fitur kelola **Music / Releases & Tracks** (termasuk upload cover album & file MP3 ke bucket `media`)
- [x] Buat fitur kelola **Live / Jadwal Manggung**
- [x] Buat fitur kelola **Shop / Merchandise & Rilisan Fisik** (termasuk upload foto produk)

### Fase 3 — Integrasi Halaman Utama
- [x] Tambahkan script CDN `@supabase/supabase-js@2` dan `js/supabase-config.js` ke `index.html`
- [x] Hubungkan bagian **Music**, **Live**, dan **Shop** di `script.js` serta `style.css` agar membaca data langsung dari Supabase (dengan fallback aman jika offline/belum dikonfigurasi)
- [x] Tambahkan dukungan `audio.crossOrigin = "anonymous"` pada pemutar audio untuk animasi waveform MP3 dari Supabase Storage (siap diuji user)

### Fase 4 — Push ke GitHub & Deploy ke Netlify
- [x] Uji seluruh alur di local (halaman utama + login/CRUD admin)
- [x] Commit dan `git push` ke repository GitHub `stukaaa/deportipop`
- [ ] Sambungkan repository GitHub ke Netlify dan verifikasi website live online
- [ ] Sesuaikan URL produksi final pada `robots.txt`, `sitemap.xml`, serta `<link rel="canonical">` dan tag Open Graph (`og:url`, `og:image`, `twitter:image`) di `index.html` setelah live di domain final (jika URL berbeda dari `https://stukaaa.github.io/deportipop/`)

---

## Catatan Teknis Penting
1. **Keamanan Auth (Fase 1):** Pastikan opsi **"Allow new users to sign up"** dimatikan di Supabase Dashboard agar orang asing tidak bisa mendaftar dan lolos rule `authenticated`.
2. **Keamanan API Key:** Gunakan hanya **Publishable key** (`sb_publishable_...`) atau **anon public key** di `js/supabase-config.js`. Jangan pernah memasukkan `secret` / `service_role` key ke kode frontend atau repository GitHub.
3. **Audio Waveform di Fase 3:** Saat nanti memutar MP3 yang tersimpan di Supabase Storage, atur `audio.crossOrigin = "anonymous"` di `script.js` sebelum membuat `MediaElementAudioSourceNode` agar animasi waveform Web Audio API tetap berfungsi.

---

## Log Perubahan

### 2026-12-14 — Inisiasi Fase 1
- **Status:** Fondasi kode Fase 1 selesai dibuat, menunggu eksekusi setup di Supabase Dashboard oleh user.
- **File baru:**
  - `supabase/schema.sql` — Skema 4 tabel (`releases`, `tracks`, `shows`, `shop_items`), trigger `updated_at`, kebijakan RLS (publik hanya baca, admin login CRUD penuh), bucket Storage `media`, serta data awal sesuai `script.js`.
  - `js/supabase-config.js` — Helper client Supabase siap pakai dengan placeholder URL & Publishable key.
  - `progress.md` — File pelacak progres dan catatan perubahan project.
- **File lama yang diubah:** Tidak ada (`index.html`, `script.js`, `style.css`, `grain.css` belum disentuh).

### 2026-12-14 — Verifikasi Koneksi Supabase & Perbaikan URL
- **Status:** Koneksi database dan tabel Supabase sudah aktif dan terverifikasi.
- **Hasil pengecekan live:**
  - `releases`: 2 baris data awal tersedia
  - `tracks`: 5 baris data awal tersedia
  - `shows`: 1 baris data awal tersedia
  - `shop_items`: 0 baris (siap diisi lewat halaman admin)
- **Perbaikan:** Menghapus akhiran `/rest/v1/` pada `SUPABASE_URL` di `js/supabase-config.js` agar SDK `@supabase/supabase-js` berjalan normal untuk REST, Auth, dan Storage.
- **Belum selesai di Fase 1:** Opsi *Allow new users to sign up* di Supabase Auth masih aktif (`disable_signup=False`) — perlu dimatikan di Dashboard sebelum halaman admin dipakai publik.

### 2026-12-14 — Selesai Fase 1 & Pembuatan Halaman Admin (Fase 2)
- **Status:** Fase 1 selesai penuh (`disable_signup=True` terverifikasi live). Halaman Admin (`admin/`) selesai dibuat dan siap diuji login & CRUD di local.
- **File baru:**
  - `admin/index.html` — Halaman Login Admin dan Dashboard 3 tab (`Music`, `Live`, `Shop`) menggunakan native `<dialog>` modal.
  - `admin/admin.css` — Styling dashboard admin yang selaras dengan palet dan tipografi Deportivo (`#F4E6DA`, `#2C6E8A`, `#35302E`, Josefin Sans & Jost).
  - `admin/admin.js` — Integrasi Supabase Auth (`signInWithPassword`, `signOut`, session guard), CRUD tabel `releases`, `tracks`, `shows`, `shop_items`, serta upload gambar & MP3 ke bucket Storage `media`.
- **File lama yang diubah:** Tidak ada (`index.html`, `script.js`, `style.css`, `grain.css` masih aman menunggu Fase 3).

### 2026-12-14 — Integrasi Halaman Utama ke Supabase (Fase 3) & Auto-Urutan Rilisan
- **Status:** Halaman utama sudah tersambung ke Supabase, dan fitur geser urutan rilisan otomatis sudah aktif di halaman admin.
- **Perubahan:**
  - `admin/index.html` & `admin/admin.js` — Menambahkan fitur *auto-reorder* `sort_order` saat tambah, edit, atau hapus rilisan (jika memilih urutan `1`, rilisan lainnya otomatis bergeser ke `2, 3, ...`), serta tombol cepat `↑` / `↓` di kartu rilisan.
  - `index.html` — Menambahkan script CDN `@supabase/supabase-js@2` dan `js/supabase-config.js`, serta menyiapkan daftar dinamis `#shoplist` pada bagian **Shop**.
  - `style.css` — Menambahkan styling katalog **Shop** dan status *Sold Out* yang selaras dengan tampilan website Deportivo.
  - `script.js` — Menghubungkan bagian **Hero**, **Music**, **Live**, dan **Shop** agar membaca data langsung dari Supabase (dengan fallback otomatis ke data bawaan jika offline), plus mengatur `audio.crossOrigin = "anonymous"` untuk MP3 dari Supabase Storage.

### 2026-12-14 — Polish Halaman Admin
- **Perubahan:**
  - `admin/index.html`, `admin/admin.css`, & `admin/admin.js` — Mengubah seluruh teks antarmuka halaman admin ke bahasa Inggris agar seragam dengan website utama, menghapus elemen `.panel-desc`, serta menambahkan auto-close 5 detik dengan transisi *smooth fade-out* pada `#status-banner`.

### 2026-12-14 — Favicon & Security Audit Awal
- **Perubahan:**
  - `favicon.ico`, `img/favicon-32x32.png`, `img/apple-touch-icon.png` — Dibuat dari `img/cosmos.jpg` untuk ikon tab browser dan perangkat mobile.
  - `index.html` & `admin/index.html` — Menambahkan tag `<link>` favicon pada kedua halaman.
  - **Security Audit (Guidance mode):** Melakukan tinjauan keamanan terhadap skema Supabase RLS, Auth, Storage, sanitasi XSS/URL di frontend, penguncian script CDN, serta kebutuhan header keamanan Netlify.

### 2026-12-14 — Perbaikan Keamanan (Hardening)
- **Perubahan:**
  - `index.html` & `admin/index.html` — Mengunci versi script CDN `@supabase/supabase-js@2.120.0` dengan hash SRI `sha384` dan `crossorigin="anonymous"`, serta membatasi picker upload gambar ke JPG/PNG/WebP/GIF.
  - `supabase/schema.sql` — Membatasi bucket Storage `media` (`file_size_limit` 15 MB dan `allowed_mime_types` khusus gambar JPG/PNG/WebP/GIF serta audio `.mp3` saja). *(Perlu dijalankan ulang bagian bucket di Supabase SQL Editor agar aktif di server).*
  - `admin/admin.js` & `script.js` — Memperketat validasi MIME sebelum upload, escaping `'` di `esc()`, dan menolak URL protocol-relative (`//...`) di `safeUrl()`.
  - `_headers` — Menambahkan header keamanan Netlify (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, dan `X-Robots-Tag: noindex, nofollow` untuk `/admin/*`).

### 2026-12-14 — Update Meta Description & SEO Crawlability (Poin 3)
- **Perubahan:**
  - `index.html` — Mempertahankan `<title>Deportivo</title>`, mengubah `meta description` menjadi `D E P O R T I V O`, dan menambahkan `<link rel="canonical">` (sementara menunjuk ke `https://deportipop.netlify.app/`).
  - `robots.txt` — Mengizinkan crawl halaman utama dan memblokir `/admin/`, serta mencantumkan referensi `Sitemap`.
  - `sitemap.xml` — Sitemap XML standar untuk halaman utama kanonikal.
  - `index.html` — Menambahkan tag Open Graph (`og:*`) dan Twitter Card menggunakan artwork `img/cosmos.jpg`.

### 2026-12-14 — Pre-Launch Check Local & Supabase (Fase 4 Langkah 1)
- **Hasil pengecekan live:**
  - Keamanan Auth Supabase terverifikasi: `disable_signup=True`, `anonymous_users=False`, `email=True`.
  - Data tabel bersih (data tes `Demo 2` sudah terhapus): `releases` 2 baris (`#1 Cosmos EP` 5 tracks, `#2 Limits From Above (Demo)` 0 tracks), `shows` 1 baris (`2026-12-19 | Jakarta | Jakarta Popfest - Christmas Party 2026`), `shop_items` 0 baris.
  - Seluruh file JS (`script.js`, `admin/admin.js`, `js/supabase-config.js`) lulus `node --check` dan seluruh endpoint lokal (`/`, `/admin/`, `/robots.txt`, `/sitemap.xml`, `/favicon.ico`) mengembalikan `HTTP 200`.

### 2026-12-14 — Reorganisasi Struktur Folder ke `assets/`
- **Perubahan:**
  - Semua CSS dipindahkan ke `assets/css/` (`style.css`, `grain.css`, `admin.css`).
  - Semua JS dipindahkan ke `assets/js/` (`script.js`, `admin.js`, `supabase-config.js`).
  - Semua gambar & favicon dipindahkan ke `assets/img/` (`cosmos.jpg`, `texture.png`, `favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png`).
  - Seluruh path di `index.html`, `admin/index.html`, `assets/css/grain.css`, `assets/js/script.js`, `assets/js/admin.js`, `assets/js/supabase-config.js`, dan `supabase/schema.sql` sudah disesuaikan (termasuk dukungan otomatis agar data lama `img/cosmos.jpg` di Supabase tetap terbaca sebagai `assets/img/cosmos.jpg`).
  - Mengganti URL canonical, Open Graph, `robots.txt`, dan `sitemap.xml` menjadi `https://stukaaa.github.io/deportipop/`.
