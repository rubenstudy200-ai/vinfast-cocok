# VinFast Cocok

Sistem informasi pemilihan mobil listrik VinFast untuk pasar Indonesia — proyek
UAS AI dalam Bisnis (Opsi A). Aplikasi membantu calon pembeli memilih model
yang sesuai dengan budget, jarak harian, jumlah penumpang, dan daya listrik
rumah, menjawab pertanyaan dari dokumen resmi dengan sitasi, mensimulasikan
biaya kepemilikan, serta mengelola booking test drive dan prospek untuk sales.

> **Disclaimer:** VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan
> aplikasi resmi VinFast. VinFast adalah merek milik VinFast Auto. Jawaban AI
> dapat salah; konfirmasi ke sales sebelum keputusan pembelian. Skor adalah
> indeks kecocokan berbasis aturan, bukan prediksi atau probabilitas.

## URL Deploy

- **Vercel:** https://vinfast-cocok.vercel.app
- **Repositori GitHub:** https://github.com/rubenstudy200-ai/vinfast-cocok

## Aset gambar

Foto kendaraan dan fasilitas di `public/images/vinfast/` diunduh dari halaman
resmi VinFast Indonesia (About Us dan halaman model) untuk keperluan proyek
akademik ini; VinFast tetap merek milik VinFast Auto dan proyek ini bukan situs
resmi VinFast. Materi yang belum tersedia ditampilkan sebagai placeholder
berlabel jelas, bukan gambar atau data karangan.

## Fitur utama

- **Dashboard pembeli satu halaman** (`/`): fitur pembeli tersusun sebagai section
  dalam satu halaman — Rekomendasi, Booking (termasuk isian nama & nomor telepon),
  Simulasi Biaya, dan Notifikasi.
  Chatbot tampil sebagai **ikon mengambang di kanan bawah** yang membuka panel chat
  tanpa meninggalkan halaman. Tamu yang belum login diarahkan ke `/masuk`.
- **Hero video di halaman pembeli**: layar penuh dengan video latar native
  `public/videos/hero-vinfast.mp4` (potongan video-only dari YouTube `eIMoNFfwjO0`)
  yang diputar tanpa suara, dipotong 13 detik pertama dan diulang terus-menerus
  tanpa kontrol/player yang terlihat; headline “Temukan mobil VinFast yang cocok
  untuk mu” dan tombol **Dapatkan rekomendasi**.
- **Section rekomendasi bertahap** di halaman pembeli: pilihan model (tab + panah + foto
  resmi + 3 statistik) → klik **Rekomendasi Mobil** → form 4 input → hasil maksimal
  3 kartu; semuanya berganti di section yang sama pada halaman utama.
- **Rekomendasi model** (`/rekomendasi`): skor aturan 4 faktor berbobot (budget
  35%, jarak 25%, penumpang 25%, daya listrik rumah 15%), maksimal 3 model,
  penjelasan LLM dengan fallback template.
- **Chatbot RAG leksikal** (`/chat`): retrieval Postgres full-text `simple` +
  `pg_trgm` (tanpa embedding), sitasi wajib `[S1]`–`[S5]`, validasi angka,
  template `tidak_tahu`/penolakan, consent opsional, dialog "Minta dihubungi
  sales" (dealer wajib).
- **Simulasi biaya** (`/simulasi-biaya`): perbandingan biaya EV vs mobil bensin
  dengan asumsi yang dapat diubah.
- **Booking test drive** (`/booking`, `/booking/[id]`, `/sales/booking`): slot
  60 menit sesuai jam dealer (WIB), consent wajib, kapasitas 1 booking aktif per
  slot, transisi status per role, riwayat, dan notifikasi.
- **Notifikasi** (`/notifikasi`): badge belum dibaca + polling 30 detik.
- **Prospek sales** (`/sales/prospek`, `/sales/prospek/[id]`): hanya prospek
  ber-consent dari booking atau permintaan sales ke dealer sendiri; klasifikasi
  kategori keraguan oleh LLM (retry 1× + fallback), `tingkat_minat` dihitung
  aturan kode (bukan LLM), riwayat chat hanya sesi ber-consent.
- **Dashboard & CRUD admin** (`/admin`, `/admin/models`, `/admin/dealers`,
  `/admin/documents`, `/admin/users`): KPI & grafik funnel (periode 7/30/90
  hari), CRUD model/dealer (soft delete via `aktif`), dokumen Markdown yang
  otomatis di-chunk + diindeks ulang, kelola role & dealer (admin terakhir tidak
  dapat diturunkan).
- **Pencatatan events funnel**: `page_view`, `recommendation_completed`,
  `booking_created`.

## Arsitektur singkat

```text
Browser (Next.js App Router, Tailwind CSS)
   │
   ├── Halaman publik & terproteksi (guard role di proxy.ts + lib/auth/server.ts)
   ├── Route handler /api/* (validasi Zod + cek sesi/role di server)
   │      ├── Supabase (Postgres + Auth + RLS) — data, dokumen/chunk, events
   │      ├── DeepSeek API (deepseek-flash, thinking disabled, JSON mode)
   │      └── Retrieval leksikal RPC match_document_chunks (ts_rank + pg_trgm)
   └── Skor rekomendasi, simulasi biaya, tingkat minat → aturan kode (bukan LLM)
```

Stack: Next.js 16 (App Router, TypeScript), Tailwind CSS, Supabase (Postgres,
Auth, RLS), DeepSeek `deepseek-flash` via endpoint OpenAI-compatible, Zod,
Vitest, deploy Vercel.

## Menjalankan secara lokal

### 1. Prasyarat

- Node.js 20+ dan npm
- Proyek Supabase (database, Auth, RLS)
- API key DeepSeek

### 2. Install dependensi

```bash
npm install
```

### 3. Siapkan Supabase

Di Supabase Dashboard → SQL Editor, jalankan migrasi berikut **berurutan**
(salin isi file SQL-nya, bukan nama filenya):

1. `supabase/migrations/20261229000000_car_models.sql`
2. `supabase/migrations/20261229000200_core_schema.sql`
3. `supabase/migrations/20261229000300_rag_retrieval.sql`

Di Authentication → Providers → Email, pastikan Email aktif. Untuk uji lokal,
matikan **Confirm email** agar akun demo bisa langsung login.

### 4. Isi `.env`

Salin `.env.example` menjadi `.env` lalu isi:

```env
DEEPSEEK_API_KEY=...
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_BASE_URL=https://api.deepseek.com

NEXT_PUBLIC_SUPABASE_URL=https://<project-id>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_SITE_URL=http://localhost:3000

DEMO_ADMIN_PASSWORD=...
DEMO_SALES1_PASSWORD=...
DEMO_SALES2_PASSWORD=...
DEMO_PEMBELI_PASSWORD=...
```

Catatan:
- `NEXT_PUBLIC_SUPABASE_URL` hanya origin `https://<project-id>.supabase.co`
  (tanpa `/rest/v1/`).
- `.env` tidak boleh di-commit; `.env` sudah ada di `.gitignore`.
- Password akun demo diatur sendiri di `.env` dan tidak ditulis di README/repo.

### 5. Cek koneksi & seed data

```bash
npm run check:supabase
npm run seed
npm run reindex   # opsional: bangun ulang chunk dokumen yang sudah ada di DB
```

`seed` membaca `data/models.json`, `data/dealers.json`, dan
`data/documents/*.md` (bila tersedia), membuat akun demo, dan data prospek
contoh.

### 6. Jalankan

```bash
npm run dev
```

Buka `http://localhost:3000`.

## Akun demo

Password setiap akun **dibaca dari `.env`** saat seed (`DEMO_*_PASSWORD`); tidak
ada password yang ditulis di repositori. Untuk demo, password disampaikan
terpisah oleh pemilik proyek.

Tiga akun demo utama yang ditampilkan di halaman `/masuk`:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.local` | `DEMO_ADMIN_PASSWORD` |
| Sales | `sales1@demo.local` | `DEMO_SALES1_PASSWORD` |
| Customer (calon pembeli) | `pembeli1@demo.local` | `DEMO_PEMBELI_PASSWORD` |

Data seed juga membuat akun contoh tambahan (`sales2@demo.local`,
`pembeli2@demo.local`, `pembeli3@demo.local` dengan `DEMO_SALES2_PASSWORD` /
`DEMO_PEMBELI_PASSWORD`) untuk memperkaya prospek contoh di dashboard sales,
tetapi akun-akun tersebut tidak ditampilkan sebagai tombol masuk cepat.

Semua nama, email, dan telepon adalah data dummy.

Halaman `/masuk` juga menyediakan tombol **"Masuk cepat dengan akun demo"** (Admin, Sales, Customer). Tombol ini hanya mengirim `accountId` ke server action; password dibaca di server dari env `DEMO_*_PASSWORD` dan tidak pernah dikirim ke browser. Jika `DEMO_*_PASSWORD` belum diisi di server, tombol akun terkait ditandai belum tersedia. Fitur ini untuk demo/UAS — hapus atau kosongkan env `DEMO_*_PASSWORD` di server bila tidak ingin tombol demo aktif.
