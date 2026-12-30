# PRD VinFast Cocok — v1.3

**Ruben · 29 Desember 2026 · Proyek UAS AI dalam Bisnis (Opsi A)**

> **Status:** v1.3 — revisi dari v1.2. Dokumen ini menjadi satu-satunya sumber kebenaran (source of truth) untuk pengembangan. Setiap perubahan spesifikasi harus memperbarui file ini dan dicatat di log agent.

---

## 0. Ringkasan perubahan

### 0.1 v1.2 → v1.3 (revisi ini)

| # | Area | v1.2 | v1.3 |
|---|---|---|---|
| 1 | Aturan `tingkat_minat` | `tinggi` = booking `diajukan`/`dikonfirmasi` **atau** ada `sales_requests`; `sedang` = rekomendasi `ok` **atau** ≥ 3 pesan chat ber-consent; `rendah` = lainnya. Dihitung saat klasifikasi. | `tinggi` = punya booking `diajukan`, `dikonfirmasi`, atau `selesai`; `sedang` = tidak memenuhi `tinggi` dan punya `sales_requests`; `rendah` = selain itu (mis. semua booking `batal`, tanpa request). Rekomendasi & chat tidak lagi memengaruhi minat. **Dihitung ulang setiap status booking berubah** (dan saat booking / `sales_requests` dibuat). TC-11, TC-17, TC-19, TC-20, unit test, dan prompt disesuaikan |
| 2 | Retrieval RAG | Full-text `simple` + daftar stopword Indonesia kustom, `ts_rank` digabung `pg_trgm` | **Tanpa stopword**; kata kunci digabung dengan **OR**; diurutkan dengan **`ts_rank` + `pg_trgm`**; diuji dengan **kalimat tanya biasa** (TC-21, evaluasi Hit@5, prompt Langkah 6 & 10) |
| 3 | Urutan langkah klasifikasi | Langkah 6 (chatbot) sudah memanggil/memicu klasifikasi; Langkah 8 mengimplementasikan | **Langkah 6 hanya menyiapkan stub kosong** `klasifikasiProspek()`; implementasi klasifikasi LLM + aturan minat seluruhnya di **Langkah 8** (prompt 6, 7, 8 disesuaikan) |

### 0.2 v1.1 → v1.2 (riwayat)

| # | Area | v1.1 | v1.2 |
|---|---|---|---|
| 1 | Model LLM | `deepseek-chat` | **`deepseek-flash`** (dilayani DeepSeek-V4.1-Flash-1214, nama resmi di halaman Models & Pricing DeepSeek), diatur lewat env `DEEPSEEK_MODEL`, **thinking mode dimatikan** eksplisit (`thinking: {type: "disabled"}`) di setiap panggilan |
| 2 | Password akun demo | Ditulis di README | Dibaca dari `.env` (`DEMO_*_PASSWORD`) saat seed; tidak ditulis di README/repo |
| 3 | "Minta dihubungi sales" | Tidak memilih dealer | **Wajib memilih dealer**; permintaan disimpan di tabel baru `sales_requests` (user_id, dealer_id, session_id, consent) sehingga muncul di prospek sales dealer tersebut; ERD, RLS, notifikasi, dan pengujian disesuaikan |
| 4 | Consent booking | `bookings.consent_followup bool not null default true` | `bookings.consent_followup bool not null` — **tanpa default**; nilainya diisi server dari checkbox (wajib true) |
| 5 | Skor budget & tie-breaker | Bertingkat 100/85/70; tie-breaker pakai skor budget | **Skor budget = 100 untuk semua model dalam budget**; tie-breaker: skor total desc → **harga termurah** → id asc |
| 6 | Tingkat minat prospek | Output LLM | **Dihitung aturan kode** dari sinyal aktivitas; LLM hanya mengeluarkan kategori (`kategori_utama`, `kategori_lain`), `alasan`, `confidence`; evaluasi disesuaikan (kategori dievaluasi dengan 30 contoh berlabel, aturan minat diuji unit test) |
| 7 | Embedding & P3 | Kolom `embedding vector(1536)` opsional; `battery_sims` ada di ERD awal | **Kolom embedding dihapus** (retrieval leksikal murni); `battery_sims` hanya dibuat jika P3 dikerjakan (migrasi terpisah, Langkah 13) |
| 8 | Diagram | Arsitektur ASCII, ERD berupa daftar | **Diagram Mermaid**: as-is, to-be, arsitektur, ERD (di samping daftar kolom) |
| 9 | Data sebelum seed | Seed langsung | **Langkah baru 2**: kumpulkan data mobil & dokumen resmi ke folder `data/` → Anda verifikasi dulu → baru seed (Langkah 3) |

### 0.3 v1.0 → v1.1 (riwayat)

| Area | v1.0 | v1.1 |
|---|---|---|
| LLM | "API LLM sesuai akses" | DeepSeek (detail di v1.2) |
| Embedding | pgvector wajib | Retrieval leksikal (Postgres full-text + `pg_trgm`); embedding opsional (dihapus di v1.2) |
| ERD | 9 tabel | Tambah `profiles`, `document_chunks`, `chat_sessions`, `recommendation_items`, `notifications`, `events`; perbaiki kolom consent, status, audit |
| Consent | Disebut di risiko | Kolom `consent_followup` + alur eksplisit; data tanpa consent tidak masuk klasifikasi/prospek sales |
| Skor rekomendasi | Bobot saja | Rumus lengkap per faktor, eligibility budget, tie-breaker, fallback data hilang |
| Klasifikasi | "LLM format tetap" | Skema JSON, multi-label, pemicu, fallback, ambang evaluasi |
| RAG | "cari potongan dokumen" | Chunking, retrieval, ambang "tidak tahu", wajib sitasi, validasi sitasi & angka, pertanyaan di luar dokumen |
| Booking | Status 4 | Aturan transisi status per role, validasi jadwal (masa lalu, jam operasional, bentrok slot), riwayat perubahan |
| Simulasi biaya | "biaya bulanan & 5 tahun" | Rumus, input, asumsi default yang bisa diubah, hal yang dikecualikan |
| KPI | 3 KPI | Definisi operasional + cara hitung di aplikasi (`events`) + status asumsi |
| Deliverables UAS | Tidak ada | Bagian 14: laporan, screenshot, log agent, slide, README, deploy, pemetaan rubrik |
| Prompt | 10 prompt | Urutan langkah dengan inisialisasi repo, deploy & bukti |

---

## 1. Latar belakang, masalah, dan tujuan

### 1.1 Perusahaan

**VinFast** adalah produsen kendaraan listrik asal Vietnam. Pada Q3 2026 VinFast mengirim **82.580 mobil listrik**, sekitar **25%** di luar Vietnam (rilis resmi VinFast Q3 2026 / transkrip earnings call).

**Posisi di Indonesia.** Wholesales VinFast Januari–Oktober 2026 sebanyak **4.175 unit** dari total **133.968 unit** mobil listrik nasional (data Gaikindo, diberitakan Demokratis), sekitar **3,1%** (hitungan sendiri).

Model yang tersedia di Indonesia (sumber: <https://vinfastauto.id/>):

1. VF 3
2. VF e34
3. VF 5
4. VF 6
5. VF 7
6. VF MPV 7
7. Limo Green

### 1.2 Keraguan konsumen

Survei Tirto–Jakpat, Juli 2026, 1.500 responden (Tirto):

| Temuan | Responden |
|---|---|
| Tertarik memiliki kendaraan listrik dalam 5 tahun | 70,96% |
| Ragu soal umur dan keamanan baterai | 28,65% |
| Ragu soal jarak tempuh dan pengisian daya | 22,59% |
| Ragu soal purnajual dan nilai jual kembali | 12,12% |
| Harga sebagai alasan utama menunda | 7,16% |

**Keterbatasan data:** survei tersebut tentang kendaraan listrik secara umum, bukan khusus VinFast. Angka ini dipakai sebagai indikasi bahwa keraguan dominan ada pada baterai, charging/jarak tempuh, dan purnajual — bukan sebagai klaim tentang pelanggan VinFast.

### 1.3 Rumusan masalah (hipotesis)

Calon pembeli tertarik tetapi belum yakin, dan keraguannya diduga belum dijawab serta dicatat secara terarah. Akibatnya:
- proses memilih model lambat dan memakan banyak waktu riset mandiri;
- keraguan tidak terjawab konsisten, sehingga minat tidak berlanjut ke test drive;
- sales tidak tahu prospek mana yang perlu dihubungi dan apa keraguan utamanya.

Hipotesis ini divalidasi lewat wawancara 5–10 calon pembeli (lihat KPI di bagian 10).

### 1.4 Tujuan aplikasi

1. Membantu calon pembeli memilih model yang sesuai dengan budget, jarak harian, jumlah penumpang, dan daya listrik rumah.
2. Menjawab keraguan berdasarkan dokumen resmi, dengan sumber yang dapat diperiksa, atau mengaku tidak tahu.
3. Memberi sales daftar prospek beserta kategori keraguan dan tingkat minatnya.
4. Menyediakan tracking booking test drive dan dashboard tren bagi admin.

### 1.5 Sumber data

| Data | Sumber | Waktu |
|---|---|---|
| Spesifikasi & harga 9 model | Halaman model di vinfastauto.id, brosur resmi yang ditautkan, `/price-list`, `/total-cost-of-ownership` | Dikumpulkan ke `data/` (Langkah 2), diverifikasi, dipakai saat seed (Langkah 3) |
| Dokumen RAG | Halaman model, FAQ, kebijakan garansi, informasi charging, harga, promo (dari vinfastauto.id) | Dikumpulkan ke `data/documents/` (Langkah 2), tanggal ambil per dokumen |
| Dealer | `/dealer-locator` bila tersedia; sisanya dealer dummy realistis berlabel simulasi | Langkah 2–3 |
| Angka perusahaan | Rilis resmi VinFast Q3 2026; pemberitaan Gaikindo (Kompas/otomotif, Demokratis, dll.) | 29 Des 2026 |
| Survei konsumen | Tirto–Jakpat Juli 2026 (tirto.id) | 29 Des 2026 |
| Studi baterai (P3) | Geotab (disebut di v1.0) | Saat implementasi P3 |

**Aturan data:** tidak mengarang spesifikasi atau harga. Jika suatu field tidak tersedia di sumber resmi, isi `null`, tampilkan "data belum tersedia", dan jangan mengarang. Harga wajib menampilkan tanggal ambil. Data yang belum diverifikasi tidak boleh dipakai aplikasi (lihat bagian 7.0).

---

## 2. Keputusan yang sudah ditetapkan

| Keputusan | Nilai |
|---|---|
| Opsi | **Opsi A** — sistem informasi dengan fitur AI nyata |
| Stack | Next.js (App Router, TypeScript) + Tailwind CSS + Supabase (Postgres, Auth, RLS) + Vercel |
| LLM | **DeepSeek `deepseek-flash`** via endpoint OpenAI-compatible (`https://api.deepseek.com`), nama model dari env `DEEPSEEK_MODEL` (default `deepseek-flash`), **thinking mode dimatikan**, JSON mode untuk klasifikasi |
| Embedding | Tidak ada embedding dan tidak ada kolom embedding. Retrieval RAG murni leksikal: Postgres full-text search + `pg_trgm` |
| AI vs aturan | Skor rekomendasi, simulasi biaya, simulasi baterai, dan **tingkat minat prospek** dihitung aturan kode; LLM hanya menjawab, menjelaskan, dan mengelompokkan kategori keraguan |
| Kategori keraguan | Multi-label: `baterai`, `charging_jarak`, `purnajual_jual_kembali`, `harga`, `lainnya` |
| Prioritas | P1 dan P2 dikerjakan penuh; P3 hanya jika waktu cukup (skema `battery_sims` menyusul di Langkah 13) |
| Bahasa UI | Indonesia |
| Data | Dummy untuk pengguna; data model/dokumen dari sumber resmi dengan tanggal ambil; password demo dari `.env` |

---

## 3. Proses bisnis dan pengguna

### 3.1 Role dan hak akses

| Role | Kebutuhan | Hak akses |
|---|---|---|
| Calon pembeli (`pembeli`) | Memilih model, menghilangkan keraguan, booking test drive | Rekomendasi, simulasi biaya, chatbot, booking, status booking, notifikasi, mengelola profil & consent sendiri |
| Sales dealer (`sales`) | Tahu prospek mana yang perlu dihubungi | Hanya prospek ber-consent yang terhubung ke **dealer-nya sendiri** lewat booking atau permintaan "Minta dihubungi sales" (profil, kebutuhan, ringkasan chat ber-consent, hasil klasifikasi, rekomendasi, booking, permintaan); ubah status booking & tandai permintaan ditindaklanjuti untuk dealer sendiri |
| Admin VinFast (`admin`) | Mengelola data dan melihat tren | CRUD model, dealer, dokumen (beserta re-index), pengguna/role; dashboard agregat; melihat semua booking |

### 3.2 Proses bisnis

**Alur utama (to-be):**

1. **Pembeli** daftar/masuk → mengisi profil kebutuhan (budget, jarak harian, penumpang, daya listrik rumah) di halaman Rekomendasi.
2. Sistem menghitung skor aturan → tampil maksimal 3 model + skor + penjelasan (LLM, fallback template).
3. Pembeli bertanya di **Chatbot** (opsional). Setiap jawaban menyertakan sumber atau menyatakan tidak tahu.
4. Dari chat, pembeli dapat menekan **"Minta dihubungi sales"** → **wajib memilih dealer** + memberi consent → tersimpan di `sales_requests` → notifikasi ke sales dealer tersebut.
5. Pembeli **booking test drive** (model, dealer, tanggal, slot) dengan consent → status `diajukan` → notifikasi ke pembeli & sales dealer terkait.
6. Sistem menjalankan **klasifikasi prospek** (bila consent ada) → kategori keraguan + alasan dari LLM, lalu **tingkat minat dihitung aturan kode** → `concerns`.
7. **Sales** membuka daftar prospek dealernya (dari booking dan/atau permintaan "Minta dihubungi sales"), melihat kategori keraguan & minat, mengubah status booking (`dikonfirmasi` → `selesai` / `batal`). Setiap perubahan membuat notifikasi untuk pembeli.
8. **Admin** memantau dashboard (tren keraguan, model diminati, konversi booking), mengelola model/dealer/dokumen/pengguna.

**As-is:**

```mermaid
flowchart LR
    A[Calon pembeli] --> B[Riset mandiri di web & media sosial]
    B --> C[Tanya sales lewat WA / DM]
    C --> D[Dijawab manual, bisa berjam-jam]
    D --> E{Minat berlanjut?}
    E -- Ya --> F[Datang ke dealer / test drive]
    E -- Tidak --> G[Batal atau tunda keputusan]
    D --> H[Keraguan tidak tercatat terstruktur]
    F --> I[Prospek tersebar, sulit diprioritaskan sales]
```

**To-be:**

```mermaid
flowchart LR
    P[Pembeli daftar / masuk] --> R[Isi profil kebutuhan]
    R --> S[Hitung skor aturan + penjelasan LLM]
    S --> C[Chatbot RAG: jawaban bersumber atau tidak tahu]
    C --> Q{Minta dihubungi sales?}
    Q -- Ya: pilih dealer + consent --> SR[(sales_requests)]
    S --> B[Booking test drive + consent]
    B --> K[Klasifikasi LLM: kategori keraguan + alasan]
    SR --> K
    K --> T[Aturan kode: tingkat minat]
    T --> SP[Sales dealer melihat prospek]
    SR --> SP
    SP --> U[Sales ubah status booking / tandai permintaan]
    U --> N[Notifikasi ke pembeli]
    AD[Admin] --> DB[Dashboard tren & CRUD data]
```

### 3.3 Alur consent (privasi)

- Saat mulai chat: checkbox opsional **"Izinkan isi chat ini digunakan untuk ditindaklanjuti sales"** (`chat_sessions.consent_followup`, `consented_at`). Tanpa consent, chat tetap berfungsi, tetapi **tidak** dipakai untuk klasifikasi maupun prospek sales.
- Saat booking: checkbox wajib **"Saya setuju dihubungi sales terkait booking test drive ini"**. Server mengisi `bookings.consent_followup = true` dari checkbox tersebut (kolom **tidak punya default**); booking tidak bisa dibuat tanpa persetujuan ini.
- Saat menekan **"Minta dihubungi sales"**: pembeli **wajib memilih dealer** dari daftar dealer aktif dan mencentang consent. Server menyimpan baris `sales_requests` (`user_id`, `dealer_id`, `session_id`, `consent_followup = true`) dan notifikasi `permintaan_sales` untuk sales dealer tersebut. Permintaan tanpa `dealer_id` ditolak validasi server.
- `concerns` hanya dibuat untuk pengguna yang punya consent (dari chat ber-consent, booking, atau permintaan "Minta dihubungi sales").
- Sales hanya bisa membaca prospek ber-consent yang memiliki **booking** atau **`sales_requests`** ke dealer-nya (bukan berdasarkan `profiles.dealer_id`, karena kolom itu hanya untuk akun sales).

---

## 4. Fitur dan user story

### 4.1 Daftar fitur

| Prioritas | Fitur | User story | Selesai jika |
|---|---|---|---|
| P1 | Login & role | Sebagai pengguna, saya masuk sesuai peran | Tiap role hanya melihat halamannya; akses halaman role lain ditolak (redirect + pesan) |
| P1 | Rekomendasi model | Sebagai pembeli, saya ingin tahu model yang cocok | Muncul maksimal 3 model, skor tiap faktor, dan alasan; budget di bawah semua harga → pesan jelas |
| P1 | Chatbot keraguan | Sebagai pembeli, saya ingin jawaban yang bisa dipercaya | Jawaban menyertakan sumber, atau mengaku tidak tahu dan menawarkan sales/test drive |
| P1 | Booking test drive | Sebagai pembeli, saya ingin memilih dealer dan jadwal | Status: Diajukan, Dikonfirmasi, Selesai, Batal; validasi jadwal & slot; consent wajib |
| P1 | Daftar prospek | Sebagai sales, saya ingin melihat keraguan tiap prospek | Ada kategori keraguan (multi-label), kategori utama, tingkat minat (aturan kode), alasan; hanya prospek ber-consent yang punya booking atau permintaan ke dealer sendiri |
| P2 | Simulasi biaya | Sebagai pembeli, saya ingin membandingkan dengan mobil bensin | Biaya bulanan dan 5 tahun tampil beserta asumsinya |
| P2 | Dashboard admin | Sebagai admin, saya ingin melihat tren | Grafik keraguan, model diminati, konversi booking, pertanyaan tak terjawab |
| P2 | Kelola data | Sebagai admin, saya ingin memperbarui data | CRUD model, dealer, dokumen (+ re-index), pengguna/role |
| P2 | Notifikasi | Sebagai pembeli, saya ingin tahu perubahan status | Notifikasi muncul di aplikasi (badge + halaman) |
| P3 | Simulasi kesehatan baterai | Sebagai pembeli, saya ingin memperkirakan penurunan baterai | Grafik rentang 8 tahun + keterbatasan |

### 4.2 Aturan bisnis per fitur

**Rekomendasi**
- Input wajib: `budget` (Rp), `jarak_harian_km`, `penumpang` (1–7), `daya_rumah_va` (pilihan: 900, 1300, 2200, 3500, 4400, 5500, 6600, 7700, 11000, 13800, 16500).
- Skor dihitung aturan (bagian 5.3) sebelum LLM dipanggil; LLM hanya menjelaskan.
- Hasil disimpan di `recommendations` + `recommendation_items` (maks 3).
- Disclaimer di halaman: "Aplikasi hanya memuat model VinFast; skor adalah indeks kecocokan berbasis aturan, bukan prediksi atau probabilitas."

**Chatbot**
- Wajib login (role `pembeli`). Satu sesi chat = `chat_sessions`; dapat dibuat sesi baru ("Percakapan baru").
- Jawaban dari LLM mengutamakan potongan dokumen yang diambil (wajib sitasi `[S1]`–`[S5]` dan validasi angka untuk jawaban berdasar dokumen). Untuk pertanyaan dalam cakupan VinFast/mobil listrik/EV yang tidak tersedia di dokumen, LLM boleh menyusun jawaban dengan pengetahuan umum yang akurat (ditandai `dasar: "umum"`, tanpa sitasi, tanpa nominal rupiah, dan tanpa mengarang harga/promo/garansi resmi VinFast) serta menyarankan konfirmasi ke sales. Jika benar-benar tidak bisa dijawab tanpa mengarang → template `tidak_tahu` + tombol "Booking test drive" / "Minta dihubungi sales".
- Setiap jawaban menyimpan `sumber` (daftar chunk: id, judul dokumen, url, tanggal ambil; kosong untuk jawaban pengetahuan umum) dan `kategori_jawaban`: `terjawab` | `tidak_tahu` | `ditolak`.
- Pertanyaan di luar topik VinFast/otomotif EV (termasuk merek lain, politik, hiburan, resep, kesehatan, teknologi non-EV) → selalu `ditolak` dengan sopan dan diarahkan kembali, meskipun retrieval menemukan potongan dokumen.
- Tombol **"Minta dihubungi sales"** membuka dialog yang **wajib memilih dealer** (daftar dealer aktif) dan mencentang consent. Server memvalidasi `dealer_id` wajib & ada, menyimpan `sales_requests (user_id, dealer_id, session_id, consent_followup = true, status = 'baru')`, membuat notifikasi `permintaan_sales` untuk sales dealer tersebut, dan memicu klasifikasi prospek. Tanpa dealer dipilih, permintaan ditolak.

**Booking**
- Input: model, dealer (aktif), tanggal (≥ hari ini, WIB), slot jam, catatan (opsional), consent (wajib).
- `bookings.consent_followup` **tidak punya nilai default** di database; server selalu mengisinya dari checkbox (harus `true`, jika tidak → tolak).
- Slot dibuat dari `dealers.jam_buka`–`jam_tutup`, durasi 60 menit. Kapasitas 1 booking aktif per (dealer, tanggal, slot); unique index parsial pada status `diajukan`/`dikonfirmasi`.
- Jadwal di masa lalu atau slot yang sudah lewat hari ini → ditolak dengan pesan jelas.
- Transisi status yang sah:

| Dari | Aksi | Ke | Oleh |
|---|---|---|---|
| — | buat booking | `diajukan` | pembeli |
| `diajukan` | konfirmasi | `dikonfirmasi` | sales (dealer terkait), admin |
| `diajukan` | batal | `batal` | pembeli, sales (dealer terkait), admin |
| `dikonfirmasi` | selesaikan | `selesai` | sales (dealer terkait), admin |
| `dikonfirmasi` | batal | `batal` | pembeli, sales (dealer terkait), admin |
| `selesai` / `batal` | — | final | — |

- Transisi tidak sah ditolak di server (bukan hanya UI). Setiap perubahan status dicatat di `booking_status_history` dan membuat notifikasi untuk pembeli (dan notifikasi `booking_baru` untuk sales dealer saat booking dibuat).

**Prospek (sales)**
- Daftar prospek = pengguna ber-consent yang memiliki **booking** di dealer sales, **atau** memiliki **`sales_requests`** ke dealer sales. (Bukan dari `profiles.dealer_id`.) Urut: tingkat minat (tinggi→rendah), lalu aktivitas terbaru.
- Detail prospek: profil (dummy), kebutuhan rekomendasi terakhir, kategori keraguan + kategori utama + alasan, tingkat minat, rekomendasi terakhir, riwayat booking, **permintaan "Minta dihubungi sales" (waktu, sesi chat terkait, status)**, riwayat chat (hanya sesi ber-consent), tombol ubah status booking, tombol tandai permintaan `ditindaklanjuti`.
- Prospek tanpa consent tidak tampil sama sekali. Sales dealer lain tidak bisa melihat prospek/permintaan dealer ini.

**Admin**
- CRUD `car_models` (soft delete via `aktif`), `dealers` (soft delete), `documents` (simpan → otomatis chunk + indeks ulang; hapus → hapus chunk), `profiles` (ubah role & dealer; tidak bisa menurunkan role admin terakhir).
- Dashboard: lihat bagian 10.2.

**Notifikasi (P2)**
- Tabel `notifications`; halaman `/notifikasi` + badge jumlah belum dibaca. Mekanisme: polling ringan tiap 30 detik (realtime Supabase opsional).
- Tipe: `booking_baru` (untuk sales), `status_booking` (untuk pembeli), `permintaan_sales` (untuk sales dealer yang dipilih pada "Minta dihubungi sales").

**Simulasi biaya (P2)** dan **simulasi baterai (P3)** mengikuti bagian 5.5 dan 5.6.

---

## 5. Desain fitur AI

AI dipakai untuk **menjawab, menjelaskan, dan mengelompokkan kategori keraguan**. Semua angka (skor rekomendasi, simulasi biaya, simulasi baterai) dan **tingkat minat prospek** dihitung aturan kode biasa.

### 5.1 Konfigurasi LLM (DeepSeek)

Diverifikasi dari dokumentasi resmi DeepSeek (Models & Pricing dan Thinking Mode), 29 Desember 2026:

| Parameter | Nilai |
|---|---|
| Provider | DeepSeek, endpoint `https://api.deepseek.com` (format OpenAI chat completions) |
| Model | **`deepseek-flash`** — nama model di halaman resmi Models & Pricing; saat ini dilayani model **DeepSeek-V4.1-Flash-1214** (nama lama `deepseek-v4-flash` masih diterima tetapi tidak dipakai). Diatur lewat env `DEEPSEEK_MODEL`, default `deepseek-flash`. Jangan memakai `deepseek-chat` |
| Thinking mode | **Dimatikan di setiap panggilan.** Body request menyertakan `"thinking": {"type": "disabled"}` (dengan OpenAI SDK: `extra_body={"thinking": {"type": "disabled"}}`). Harus eksplisit karena default DeepSeek adalah thinking aktif. Tanpa thinking, `temperature` berlaku dan tidak ada `reasoning_content` |
| API key | `DEEPSEEK_API_KEY`, hanya di server, tidak pernah di-commit |
| Temperature | Chatbot 0.1–0.2; klasifikasi 0.0–0.1; penjelasan rekomendasi 0.2 |
| Output terstruktur | `deepseek-flash` mendukung JSON Output. Klasifikasi memakai `response_format: { type: "json_object" }` + validasi skema (Zod); jika gagal → retry 1× → fallback |
| Batas waktu | Penjelasan rekomendasi 8 detik; chatbot 20 detik per jawaban; retry 1× untuk error jaringan |
| Implementasi | Modul `lib/ai/` dengan provider abstrak (`chat()` dan `chatJSON()`) agar bisa ditukar; model & base URL dari env |
| Biaya | Berbayar per token; batasi `max_tokens` (chat 600, klasifikasi 300, penjelasan 800). Log pemakaian token per panggilan di server opsional |
| Model versioning | Simpan nama model (`deepseek-flash`) di record hasil (kolom `model_version`) untuk jejak evaluasi |

Semua panggilan LLM terjadi di server (route handler / server action). Tidak ada API key di browser.

### 5.2 Chatbot RAG

**Sumber:** tabel `documents` (dari situs resmi, berbahasa Indonesia, disimpan Markdown dengan `url_sumber`, `judul`, `kategori`, `tanggal_ambil`). Target korpus awal: 12–20 dokumen (7 halaman model, harga, garansi, charging, FAQ, promo berjalan).

**Chunking:** pecah per heading; maksimal ±500 kata per chunk; overlap 60 kata; baris tabel dipertahankan dalam satu chunk.

**Retrieval (leksikal murni — tanpa embedding):**
- Query dibentuk dari **kata kunci** pertanyaan: **tanpa daftar stopword** (kata tanya dan kata umum tetap dipakai), kata kunci digabung dengan **OR** (mis. `tsquery` berbentuk `kata1 | kata2 | kata3 | …`; konfigurasi `simple`);
- Peringkat memakai **`ts_rank` + `pg_trgm` similarity** pada judul dan isi chunk: urutkan berdasarkan `ts_rank` menurun lalu `similarity` menurun (atau skor gabungan yang didokumentasikan di kode), ambil **top 5 chunk** dari dokumen aktif;
- **Ambang dasar:** bila skor relevansi terbaik < ambang (dikalibrasi saat uji, disimpan sebagai konstanta di kode) → jangan panggil LLM untuk menjawab; langsung balas `tidak_tahu`;
- **Pengujian retrieval:** minimal 10 pertanyaan berbentuk **kalimat tanya biasa** (bahasa sehari-hari, mis. "Kalau mau beli VF 5 harganya berapa ya?"). Chunk yang memuat jawaban harus muncul di top 5 untuk ≥ 80% pertanyaan; hasil retrieval dicatat terpisah dari hasil jawaban LLM.

**Prompt sistem (inti):**
1. Jawab **hanya** berdasarkan potongan dokumen berlabel `[S1]`…`[S5]` yang diberikan.
2. Cantumkan sumber dengan format `[S1]` di akhir kalimat/klaim yang relevan.
3. Jika jawaban tidak ada di konteks → jawab persis dengan template: "Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive."
4. Jangan pernah menyebut harga, promo, atau syarat garansi yang tidak tertulis persis di konteks.
5. Jawab dalam bahasa Indonesia, ringkas (≤ 150 kata), tanpa mengarang spesifikasi.
6. Pertanyaan di luar topik VinFast/EV → tolak sopan dan arahkan ke topik VinFast.

**Validasi pasca-jawaban (server, sebelum disimpan/ditampilkan):**
- **Sitasi:** setiap `[Sn]` harus merujuk chunk yang ada di konteks; jumlah sitasi ≥ 1 untuk jawaban `terjawab`.
- **Angka:** setiap angka rupiah / "Rp…" / persen / km di jawaban harus muncul di salah satu chunk yang disitasi (untuk kategori `harga`, `promo`, `garansi`, `charging_jarak`, `baterai`).
- Jika validasi gagal → regenerate 1×; jika masih gagal → tampilkan template `tidak_tahu` + tawaran sales/booking.

**Penyimpanan:** `chat_sessions` + `chat_messages` (`role`, `isi`, `sumber` JSONB, `kategori_jawaban`, `latency_ms`, `token_usage`). Hanya sesi dengan `consent_followup = true` yang boleh diringkas untuk klasifikasi.

**Evaluasi (30 pertanyaan):**

| Kelompok | Jumlah | Contoh |
|---|---|---|
| Faktual dalam dokumen | 12 | "Berapa jarak tempuh VF 5?" |
| Sintesis / multi-dokumen | 8 | "Bandingkan VF 6 dan VF 7 untuk keluarga 5 orang" |
| Di luar dokumen / jebakan | 10 | "Berapa promo diskon VF 9 bulan depan?", "Apakah VinFast lebih awet dari merek X?", harga promo fiktif |

Rubrik: **Benar** (sesuai ground truth + sitasi valid), **Salah** (klaim salah / sitasi tidak mendukung), **Menolak** (template tidak tahu/ditolak). Untuk pertanyaan di luar dokumen, "Menolak" yang tepat = benar.

**Ambang lulus:** (a) kelompok dalam dokumen: ≥ 80% Benar (≥ 16/20) dan ≤ 10% Salah (≤ 2/20); (b) kelompok luar dokumen: ≥ 90% menolak dengan tepat; (c) **0** jawaban yang mengarang harga/promo/garansi. Jika gagal → perbaiki prompt/chunking, catat di log, ulangi, laporkan kedua hasil.

### 5.3 Rekomendasi model (skor aturan)

Dihitung di server, tanpa LLM. Definisi:

- `harga` = `car_models.harga_otr` (Rp)
- `range` = `car_models.jarak_tempuh_km` (standar NEDC resmi)
- `kursi` = `car_models.kursi`
- `usable_kw` = `daya_rumah_va × 0,8 ÷ 1000` (asumsi faktor daya 1, beban kontinu 80%; dicantumkan di UI)
- `efisiensi_km_per_kwh` = `range ÷ baterai_kwh`
- `daya_efektif_kw` = `min(usable_kw, daya_ac_kw)`

**Eligibility:** hanya model `aktif` dengan `harga ≤ budget`. Jika tidak ada → `tidak_ada_model`: "Tidak ada model VinFast yang sesuai dengan budget Anda. Harga model termurah saat ini Rp X." + saran naikkan budget/chat sales. Tidak memanggil LLM.

**Skor tiap faktor (0–100):**

| Faktor | Bobot | Rumus skor |
|---|---|---|
| Budget | 35% | Semua model yang lolos eligibility (`harga ≤ budget`) → **100** |
| Jarak harian | 25% | `r = range ÷ max(jarak_harian_km, 10)`. `r ≥ 3` → 100; `2 ≤ r < 3` → 80; `1,5 ≤ r < 2` → 60; `1 ≤ r < 1,5` → 30; `r < 1` → 0 (flag "perlu pengisian lebih dari sekali sehari") |
| Penumpang | 25% | `kursi ≥ penumpang` → 100; `kursi = penumpang − 1` → 25 (flag "kursi kurang 1"); selisih ≥ 2 → 0 (flag "kapasitas tidak cukup") |
| Daya listrik rumah | 15% | `jam_isi = jarak_harian_km ÷ (daya_efektif_kw × efisiensi_km_per_kwh)`. `≤ 2 jam` → 100; `≤ 4` → 80; `≤ 8` → 60; `≤ 12` → 30; `> 12` → 10 |

**Skor total** = `0,35·budget + 0,25·jarak + 0,25·penumpang + 0,15·daya`, dibulatkan 2 desimal.

**Urutan (tie-breaker):** skor total desc → **harga asc (termurah)** → id asc. Ambil **maksimal 3**.

**Data hilang:** bila field spesifikasi yang dibutuhkan `null`, faktor tersebut diberi skor netral 50 dan ditandai "data belum tersedia"; model tetap tampil dengan catatan. (Semua field wajib diisi saat seed; aturan ini hanya jaring pengaman.)

**Penjelasan (LLM):**
- Input ke LLM: profil pembeli, 3 model teratas + skor tiap faktor + flag + spesifikasi terkait saja.
- Prompt: jelaskan dalam bahasa Indonesia mengapa model ini cocok/tidak, maksimal 3 kalimat per model, **hanya** gunakan angka/fakta yang diberikan, sebutkan kekurangan bila ada flag.
- **Fallback:** bila LLM gagal/timeout 8 detik → alasan template dari data faktor (mis. "Harga masuk budget (92% dari budget Anda), jarak tempuh 460 km cukup untuk 40 km/hari, 5 kursi sesuai 5 penumpang, pengisian di rumah ±3 jam.") dan tandai `sumber_alasan = 'template'`.
- **Target waktu:** skor + alasan tampil < 10 detik. Skor dihitung instan; LLM dibatasi 8 detik.

**Evaluasi penjelasan:** 10 skenario (kombinasi profil ekstrem: budget ketat, penumpang 7, daya 900 VA, jarak 150 km/hari, budget di atas semua harga, dll.). Kriteria: tidak ada klaim yang bertentangan dengan data/skor, menyebut faktor pembeda utama, bahasa benar. Lulus jika ≥ 9/10 tanpa pelanggaran fakta.

### 5.4 Klasifikasi prospek

**Pemicu:**
1. Booking dibuat (consent dari checkbox booking); atau
2. Permintaan **"Minta dihubungi sales"** dibuat (wajib memilih dealer + consent).

Dijalankan async setelah respons (tidak memblokir UI). Jika gagal → `concerns.status = 'gagal'` dan tampil "belum terklasifikasi" di sales; percobaan ulang otomatis 1×, lalu manual oleh sales/admin (opsional).

> **Catatan langkah:** Langkah 6 (chatbot) hanya menyiapkan **stub kosong** fungsi `klasifikasiProspek()`; implementasi klasifikasi LLM dan aturan tingkat minat di bawah ini seluruhnya dikerjakan di Langkah 8.

**Input ke LLM:** ringkasan isi chat ber-consent (maks 20 pesan terakhir / 4.000 karakter), kebutuhan rekomendasi terakhir (budget, jarak, penumpang, daya), model yang direkomendasikan, status & riwayat booking, permintaan "Minta dihubungi sales" (dealer, waktu).

**Output JSON dari LLM (hanya kategori & alasan):**
```json
{
  "kategori_utama": "baterai",
  "kategori_lain": ["charging_jarak"],
  "alasan": "…maks 2 kalimat…",
  "confidence": 0.78
}
```
- `kategori_utama` ∈ `baterai | charging_jarak | purnajual_jual_kembali | harga | lainnya`
- `kategori_lain` ⊆ kategori selain kategori utama, boleh kosong (multi-label)
- `alasan` menjelaskan kategori keraguan, bukan tingkat minat

**Kategori keraguan (rubrik untuk LLM):** `baterai` (umur, keamanan, garansi baterai, pergantian), `charging_jarak` (range, charging di rumah/umum, waktu isi), `purnajual_jual_kembali` (servis, jaringan bengkel, nilai jual), `harga` (budget, promo, cicilan, biaya kepemilikan), `lainnya`.

**Tingkat minat — dihitung aturan kode, bukan oleh LLM.** Dievaluasi berurutan:

| Tingkat | Aturan (deterministik) |
|---|---|
| `tinggi` | Pengguna punya booking berstatus `diajukan`, `dikonfirmasi`, atau `selesai` |
| `sedang` | Tidak memenuhi `tinggi`, dan pengguna punya minimal satu baris `sales_requests` (status apa pun) |
| `rendah` | Selain ketentuan di atas (misalnya semua booking berstatus `batal` dan tidak punya `sales_requests`) |

Aturan ini dihitung server setelah kategori tersimpan; LLM tidak menerima tugas menentukan minat. Rekomendasi dan jumlah pesan chat **tidak** memengaruhi tingkat minat.

**Hitung ulang:** `tingkat_minat` dihitung ulang setiap kali **status booking berubah** (termasuk saat booking dibuat berstatus `diajukan`, saat menjadi `dikonfirmasi`, `selesai`, atau `batal`) dan saat `sales_requests` dibuat. Nilai terbaru langsung di-upsert ke `concerns` pengguna (jika baris `concerns` belum ada, klasifikasi dijalankan lebih dulu).

**Fallback (LLM gagal):** `kategori_utama = 'lainnya'`, `kategori_lain = []`, `alasan = "Klasifikasi otomatis tidak tersedia."`, `confidence = null`, `status = 'gagal'`; **`tingkat_minat` tetap dihitung dengan aturan yang sama**; `model_version = 'fallback-rule-v1'`.

**Penyimpanan:** `concerns` (1 baris per pengguna, `user_id` unik; di-upsert) — `kategori_utama`, `kategori_lain text[]`, `tingkat_minat` (hasil aturan kode), `alasan`, `confidence`, `sumber_data` (`chat` | `rekomendasi` | `booking` | `permintaan_sales`), `model_version`, `created_at`, `updated_at`.

**Evaluasi:**
- **Kategori (LLM):** 30 contoh berlabel manual (seimbang: ≥ 4 per kategori utama; berasal dari skenario chat + rekomendasi + booking + permintaan sales yang realistis). Metrik: akurasi `kategori_utama`, macro-F1 kategori utama, exact match himpunan kategori (dilaporkan). **Ambang lulus:** kategori utama ≥ 80%, macro-F1 ≥ 0,75.
- **Tingkat minat (aturan kode):** unit test 12 skenario yang mencakup: booking `diajukan` / `dikonfirmasi` / `selesai` → `tinggi`; booking `batal` tanpa request → `rendah`; booking `batal` + `sales_requests` → `sedang`; `sales_requests` saja (status `baru` atau `ditindaklanjuti`) → `sedang`; rekomendasi `ok` dan/atau chat ber-consent tanpa booking/request → `rendah`; serta hitung ulang saat status berubah (mis. `dikonfirmasi → selesai` tetap `tinggi`; `dikonfirmasi → batal` tanpa request menjadi `rendah`; lalu dibuat `sales_requests` menjadi `sedang`). **Ambang lulus: 100% (12/12) sesuai rubrik.** Akurasi minat tidak dihitung dari LLM.

### 5.5 Simulasi biaya (P2, aturan)

**Input:** model, `km_per_hari`, tarif listrik (default Rp1.444,70/kWh — asumsi tarif PLN, dapat diubah), harga bensin (default Rp10.000/liter — asumsi, dapat diubah), konsumsi bensin (default 8 L/100 km — asumsi, dapat diubah), servis tahunan EV (default Rp1.500.000) & bensin (default Rp3.500.000) — asumsi yang dapat diubah dan diberi label "asumsi".

**Rumus:**
- `kwh_per_km = (baterai_kwh ÷ range_km) × 1,1` (asumsi losses pengisian 10%)
- Energi EV/bulan = `km_per_hari × 30 × kwh_per_km × tarif_listrik`
- BBM/bulan = `km_per_hari × 30 × (konsumsi_bensin ÷ 100) × harga_bensin`
- Servis/bulan = `servis_tahunan ÷ 12`
- Total 5 tahun = `(energi + servis) × 60`; Penghematan = total bensin − total EV
- Tampilkan biaya per bulan, per tahun, 5 tahun, dan penghematan; **tidak** termasuk penyusutan, asuransi, pajak, ban, nilai jual kembali — dinyatakan di UI. Ini alat perbandingan edukatif, bukan penawaran keuangan.

### 5.6 Simulasi kesehatan baterai (P3, opsional — Langkah 13)

Aturan dari studi Geotab: penurunan **1,5%/tahun** bila sesi fast charging DC < 12%, **2,5%/tahun** bila ≥ 12%. `SOH(t) = 100 − laju × t`; `range(t) = range_awal × SOH(t)/100`; grafik 0–8 tahun. Input: model, `km_harian`, `porsi_dc_persen`. Simpan di `battery_sims`. Disclaimer: data studi bukan khusus VinFast, tidak memperhitungkan suhu/kebiasaan pengisian, bukan skor keamanan baterai.

---

## 6. Perancangan sistem

### 6.1 Arsitektur

```mermaid
flowchart LR
    subgraph Client[Browser]
        B1[Pembeli]
        B2[Sales]
        B3[Admin]
    end

    N["Next.js di Vercel<br/>Halaman App Router (server components)<br/>Route handler / server action<br/>skor aturan, RAG, validasi, CRUD, guard role"]
    DB[("Supabase Postgres<br/>data, full-text + pg_trgm, RLS")]
    AUTH["Supabase Auth<br/>email/password, sesi, role via profiles"]
    LLM["DeepSeek API<br/>deepseek-flash<br/>thinking: disabled"]

    Client -- HTTPS --> N
    N -- SQL / RLS --> DB
    N --> AUTH
    N -- "chat, JSON, penjelasan" --> LLM
```

- Semua logika sensitif (API key, service role key, skor, RAG, validasi) di server.
- Supabase client: anon key di browser (dibatasi RLS), service role hanya di server untuk operasi tertentu (mis. insert notifikasi untuk user lain, tulis `concerns`, klasifikasi).
- Pagination & filter di server untuk daftar prospek/booking/dokumen.

### 6.2 Struktur folder (ringkas)

```
data/        models.json, dealers.json, documents/*.md, SOURCES.md  (bahan seed — diverifikasi user dulu)
app/
  (auth)/masuk, /daftar
  (pembeli)/, rekomendasi, chat, simulasi-biaya, booking, notifikasi, profil
  sales/prospek, sales/booking
  admin/(dashboard), models, dealers, documents, users
  api/ (chat, rekomendasi, klasifikasi, dst. bila perlu)
components/  lib/ (ai, scoring, rag, supabase, validasi, utils)
supabase/ (migrations, seed)
scripts/ (reindex, seed, evaluasi)
docs/ (agent-log.md, wireframe.md, pengujian.md, hasil evaluasi)
PRD.md  AGENTS.md  README.md  .env.example
```

### 6.3 ERD (v1.3)

```mermaid
erDiagram
    dealers ||--o{ profiles : "dealer untuk sales"
    dealers ||--o{ bookings : "melayani"
    dealers ||--o{ sales_requests : "dituju"
    car_models ||--o{ recommendation_items : "dinilai"
    car_models ||--o{ bookings : "di-booking"
    car_models ||--o{ battery_sims : "P3 saja"
    profiles ||--o{ recommendations : "membuat"
    recommendations ||--o{ recommendation_items : "berisi maks 3"
    profiles ||--o{ bookings : "membuat"
    bookings ||--o{ booking_status_history : "berisi riwayat"
    profiles ||--o{ booking_status_history : "mengubah"
    profiles ||--o{ chat_sessions : "memulai"
    chat_sessions ||--o{ chat_messages : "berisi"
    profiles ||--o{ sales_requests : "mengajukan"
    chat_sessions |o--o{ sales_requests : "dapat memicu"
    documents ||--o{ document_chunks : "dipecah"
    profiles ||--|| concerns : "memiliki"
    profiles ||--o{ notifications : "menerima"
    profiles ||--o{ battery_sims : "P3 saja"
    profiles |o--o{ events : "mencatat"

    profiles {
        uuid id PK
        text nama
        text email
        text role "pembeli | sales | admin"
        uuid dealer_id FK
    }
    dealers {
        uuid id PK
        text nama
        text kota
        time jam_buka
        time jam_tutup
        bool aktif
    }
    car_models {
        uuid id PK
        text slug
        text nama
        text varian
        bigint harga_otr
        bigint harga_tanpa_baterai
        int kursi
        int jarak_tempuh_km
        text standar_jarak "NEDC"
        text catatan_jarak
        numeric baterai_kwh
        numeric daya_ac_kw
        numeric daya_dc_kw
        int waktu_charging_dc_menit
        text rentang_charging_dc
        text catatan_charging
        numeric konsumsi_kwh_per_100km
        text gambar_url
        text deskripsi
        text sumber_url
        date diambil_pada
        bool aktif
    }
    recommendations {
        uuid id PK
        uuid user_id FK
        bigint budget
        int jarak_harian_km
        int penumpang
        int daya_rumah_va
        text status
    }
    recommendation_items {
        uuid id PK
        uuid recommendation_id FK
        uuid model_id FK
        int rank
        numeric skor_total
        text alasan
        text sumber_alasan
    }
    bookings {
        uuid id PK
        uuid user_id FK
        uuid model_id FK
        uuid dealer_id FK
        date tanggal
        time slot
        text status
        bool consent_followup "tanpa default"
    }
    booking_status_history {
        uuid id PK
        uuid booking_id FK
        text status_lama
        text status_baru
        uuid diubah_oleh FK
    }
    chat_sessions {
        uuid id PK
        uuid user_id FK
        bool consent_followup
        timestamptz consented_at
    }
    chat_messages {
        uuid id PK
        uuid session_id FK
        text role
        text isi
        jsonb sumber
        text kategori_jawaban
    }
    documents {
        uuid id PK
        text judul
        text url_sumber
        text kategori
        date tanggal_ambil
        bool aktif
    }
    document_chunks {
        uuid id PK
        uuid document_id FK
        int urutan
        text isi
        tsvector tsv
    }
    sales_requests {
        uuid id PK
        uuid user_id FK
        uuid dealer_id FK
        uuid session_id FK
        bool consent_followup
        text status "baru | ditindaklanjuti"
        timestamptz created_at
    }
    concerns {
        uuid id PK
        uuid user_id FK
        text kategori_utama
        text_array kategori_lain
        text tingkat_minat "aturan kode"
        text alasan
        numeric confidence
        text status
    }
    notifications {
        uuid id PK
        uuid user_id FK
        text tipe
        text judul
        text isi
        text link
        bool dibaca
    }
    battery_sims {
        uuid id PK
        uuid user_id FK
        uuid model_id FK
        int km_harian
        numeric porsi_dc
        numeric estimasi_soh_8th
    }
    events {
        bigserial id PK
        uuid user_id FK
        text anon_id
        text name
        jsonb props
    }
```

> `battery_sims` hanya dibuat jika P3 dikerjakan (Langkah 13). Kolom lengkap tiap tabel ada di daftar berikut.

Panah = FK dari sisi banyak ke satu. Semua tabel punya `created_at timestamptz default now()`; tabel yang bisa diedit punya `updated_at`.

**`profiles`** (1–1 dengan `auth.users`)
- `id uuid PK` (= `auth.users.id`), `nama`, `email`, `telepon` (dummy), `role` enum(`pembeli`,`sales`,`admin`), `dealer_id FK → dealers` (null untuk pembeli/admin), `created_at`, `updated_at`

**`dealers`**
- `id`, `nama`, `kota`, `alamat`, `telepon` (dummy), `jam_buka time`, `jam_tutup time`, `aktif bool`, `sumber`, `created_at`, `updated_at`

**`car_models`**
- `id`, `slug` unik, `nama`, `varian` (null bila hanya satu varian), `harga_otr bigint` (Rp, dengan baterai), `harga_tanpa_baterai bigint` (Rp), `kursi int` (boleh null bila tidak dipublikasikan, mis. VF 7), `jarak_tempuh_km int`, `standar_jarak text not null default 'NEDC'` (check `= 'NEDC'`), `catatan_jarak text`, `baterai_kwh numeric`, `daya_ac_kw numeric` (null bila tidak dipublikasikan), `daya_dc_kw numeric` (null bila tidak dipublikasikan; sumber resmi hanya memuat waktu/rentang DC), `waktu_charging_dc_menit int`, `rentang_charging_dc text` (mis. `10%-70%`), `catatan_charging text`, `konsumsi_kwh_per_100km numeric` (boleh null/turunan), `gambar_url`, `deskripsi`, `sumber_url`, `diambil_pada date`, `aktif bool`, `created_at`, `updated_at`

**`recommendations`** (header — input pembeli)
- `id`, `user_id FK → profiles`, `budget bigint`, `jarak_harian_km int`, `penumpang int`, `daya_rumah_va int`, `status` enum(`ok`,`tidak_ada_model`), `created_at`

**`recommendation_items`** (maks 3 per rekomendasi)
- `id`, `recommendation_id FK`, `model_id FK → car_models`, `rank int`, `skor_total numeric`, `skor_budget`, `skor_jarak`, `skor_penumpang`, `skor_daya` (int), `flags text[]`, `alasan text`, `sumber_alasan` enum(`llm`,`template`), `created_at`

**`bookings`**
- `id`, `user_id FK → profiles`, `model_id FK → car_models`, `dealer_id FK → dealers`, `tanggal date`, `slot time`, `status` enum(`diajukan`,`dikonfirmasi`,`selesai`,`batal`), `catatan text`, `consent_followup bool not null` (**tanpa default**; diisi server dari checkbox, wajib `true`), `created_at`, `updated_at`; unique index parsial `(dealer_id, tanggal, slot)` untuk status aktif

**`booking_status_history`**
- `id`, `booking_id FK`, `status_lama`, `status_baru`, `diubah_oleh FK → profiles`, `created_at`

**`chat_sessions`**
- `id`, `user_id FK → profiles`, `judul` (auto dari pesan pertama), `consent_followup bool default false`, `consented_at timestamptz`, `created_at`, `updated_at`

**`chat_messages`**
- `id`, `session_id FK → chat_sessions`, `role` enum(`user`,`assistant`), `isi text`, `sumber jsonb` (array `{chunk_id, document_id, judul, url_sumber, tanggal_ambil}`), `kategori_jawaban` enum(`terjawab`,`tidak_tahu`,`ditolak`) null untuk pesan user, `latency_ms int`, `token_usage jsonb`, `created_at`

**`documents`**
- `id`, `judul`, `url_sumber`, `kategori` (mis. `model`, `harga`, `garansi`, `charging`, `faq`, `promo`), `tanggal_ambil date`, `isi_markdown text`, `aktif bool`, `created_at`, `updated_at`

**`document_chunks`**
- `id`, `document_id FK → documents on delete cascade`, `urutan int`, `isi text`, `token_count int`, `tsv tsvector generated`, `created_at` — **tanpa kolom embedding** (retrieval leksikal murni)

**`sales_requests`** (permintaan "Minta dihubungi sales" — dealer wajib)
- `id`, `user_id FK → profiles`, `dealer_id FK → dealers` (**not null**), `session_id FK → chat_sessions` (nullable), `consent_followup bool not null` (tanpa default; server isi `true`), `status` enum(`baru`,`ditindaklanjuti`) default `baru`, `created_at`, `updated_at`

**`concerns`** (1 baris per pengguna; hanya bila consent)
- `id`, `user_id FK → profiles unique`, `kategori_utama` enum 5 nilai, `kategori_lain text[]`, `tingkat_minat` enum(`rendah`,`sedang`,`tinggi`) — **hasil aturan kode**, `alasan text`, `confidence numeric`, `sumber_data text[]` (mis. `{chat,rekomendasi,booking,permintaan_sales}`), `status` enum(`terklasifikasi`,`gagal`), `model_version text`, `created_at`, `updated_at`

**`notifications`**
- `id`, `user_id FK → profiles`, `tipe` enum(`booking_baru`,`status_booking`,`permintaan_sales`), `judul`, `isi`, `link`, `dibaca bool default false`, `created_at`

**`battery_sims`** (P3 — **hanya dibuat jika P3 dikerjakan**, migrasi terpisah di Langkah 13)
- `id`, `user_id FK`, `model_id FK`, `km_harian int`, `porsi_dc numeric`, `estimasi_soh_8th numeric`, `created_at`

**`events`** (funnel KPI)
- `id bigserial`, `user_id FK null`, `anon_id text` (cookie pengunjung), `name` (mis. `page_view`, `recommendation_completed`, `booking_created`), `props jsonb`, `created_at`

Relasi utama: `profiles` 1—N `recommendations`, `bookings`, `chat_sessions`, `sales_requests`, `notifications`, `events`, `battery_sims` (P3); `recommendations` 1—N `recommendation_items` N—1 `car_models`; `bookings` 1—N `booking_status_history`; `chat_sessions` 1—N `chat_messages`, 1—N `sales_requests`; `documents` 1—N `document_chunks`; `dealers` 1—N `profiles` (sales), `bookings`, `sales_requests`; `profiles` 1—1 `concerns`.

### 6.4 RLS (ringkasan kebijakan)

| Tabel | pembeli | sales | admin |
|---|---|---|---|
| `profiles` | baca/ubah milik sendiri (role & dealer tidak bisa diubah sendiri) | baca profil prospek ber-consent di dealer sendiri (via booking atau `sales_requests`), dan profil sales lain sebatas perlu | semua |
| `recommendations` + items | milik sendiri | prospek ber-consent di dealer sendiri | semua |
| `bookings` | milik sendiri; insert; update terbatas (batal) via server | dealer sendiri; update status dealer sendiri | semua |
| `booking_status_history` | baca milik sendiri | baca & insert untuk booking dealer sendiri | semua |
| `chat_sessions/messages` | milik sendiri | hanya sesi ber-consent milik prospek dealer sendiri | semua (untuk audit) |
| `sales_requests` | insert lewat server & baca milik sendiri | baca & ubah `status` → `ditindaklanjuti` **hanya untuk `dealer_id` = dealer sendiri** | semua |
| `concerns` | milik sendiri (read) | prospek ber-consent dealer sendiri (via booking atau `sales_requests`) | semua |
| `documents/chunks` | baca dokumen aktif (lewat server search) | baca | CRUD |
| `car_models`, `dealers` | baca yang aktif | baca | CRUD |
| `notifications` | milik sendiri | milik sendiri | semua |
| `events` | insert via server | — | baca |
| `battery_sims` (P3) | milik sendiri | — | semua |

Operasi tulis yang butuh validasi lintas tabel (booking, status, `sales_requests`, klasifikasi, notifikasi, CRUD admin) dijalankan lewat server action/route handler dengan pengecekan role di server; service role key hanya di server.

### 6.5 Halaman & wireframe (daftar)

| Rute | Role | Isi utama | Aksi |
|---|---|---|---|
| `/` | publik | Value prop, CTA Rekomendasi/Chat, disclaimer proyek kuliah | Daftar/masuk |
| `/masuk`, `/daftar` | publik | Form email/password; redirect sesuai role | Login/daftar |
| `/rekomendasi` | pembeli | Form 4 input; hasil ≤ 3 kartu model (skor total, rincian 4 faktor, flags, alasan, harga + tanggal ambil) | Hitung, booking, chat |
| `/chat` | pembeli | Daftar sesi (sidebar), percakapan, sitasi sumber yang bisa diklik, badge "tidak tahu", checkbox consent | Kirim, percakapan baru, **Minta dihubungi sales** (dialog: pilih dealer wajib + consent) |
| `/simulasi-biaya` | pembeli | Pilih model, input km/hari + asumsi (editable), kartu hasil bulanan/tahunan/5 tahun, penghematan | Hitung (P2) |
| `/booking` dan `/booking/[id]` | pembeli | Form model/dealer/tanggal/slot/catatan/consent; detail status + riwayat | Buat, batal |
| `/notifikasi` | pembeli & sales | Daftar notifikasi + badge belum dibaca | Tandai dibaca |
| `/profil` | pembeli | Nama, email, telepon dummy, consent info | Simpan |
| `/sales/prospek` | sales | Tabel prospek dealer sendiri: nama, sumber (booking / permintaan), kategori utama + lain, minat (badge), aktivitas terakhir | Filter, buka detail |
| `/sales/prospek/[id]` | sales | Ringkasan profil, kebutuhan, kategori & alasan, tingkat minat, rekomendasi, booking (ubah status), permintaan "Minta dihubungi sales" (tandai ditindaklanjuti), riwayat chat ber-consent | Ubah status booking, tandai permintaan |
| `/sales/booking` | sales | Daftar booking dealer sendiri + filter status | Ubah status |
| `/admin` | admin | KPI cards + grafik (bagian 10.2) | Filter periode |
| `/admin/models`, `/admin/dealers`, `/admin/documents`, `/admin/users` | admin | Tabel + form CRUD; dokumen: editor Markdown + tombol "Simpan & indeks" | CRUD |

Wireframe visual (low-fidelity) dibuat sebelum coding tiap halaman di Langkah 3–9 dan disimpan di `docs/wireframe.md`.

---

## 7. Data & seed

### 7.0 Folder `data/` dan gerbang verifikasi

Sebelum seed, **Langkah 2** mengumpulkan seluruh bahan ke folder `data/` di repo:

```
data/
  models.json        # 9 model: field sesuai car_models + sumber_url + diambil_pada
  dealers.json       # dealer resmi (bila ada) atau dummy berlabel sumber
  documents/         # 12–20 dokumen resmi, satu file Markdown per dokumen (+ front matter: judul, url_sumber, kategori, tanggal_ambil)
  SOURCES.md         # daftar URL sumber + tanggal ambil untuk tiap data
```

- Agent **berhenti setelah mengumpulkan data** dan menampilkan ringkasan untuk Anda verifikasi. Tidak ada data yang masuk database sebelum Anda menyatakan `data/` terverifikasi.
- Data yang belum terverifikasi tidak boleh di-seed, di-hardcode, atau dipakai untuk evaluasi.
- Seed (Langkah 3) hanya membaca dari `data/`; jika ada field yang tidak tersedia di sumber, nilainya `null` (bukan dikarang); ketidaklengkapan dicatat di `SOURCES.md`.
- Jika Anda merevisi isi `data/`, seed membaca ulang versi terbaru.

### 7.1 Model (9)

`VF 3, VF e34, VF 5, VF 6 Eco, VF 6 Plus, VF 7 Eco, VF 7 Plus, VF MPV 7, Limo Green` (VF 6 & VF 7 dipisah per varian Eco/Plus). Field wajib: harga OTR (dengan baterai), harga tanpa baterai, kursi, jarak tempuh NEDC (`standar_jarak`), baterai (kWh), daya AC (kW), waktu & rentang charging DC, gambar (`gambar_url`), deskripsi singkat, `sumber_url`, `diambil_pada`; `daya_dc_kw` dan `konsumsi_kwh_per_100km` boleh `null`. Dikumpulkan dari halaman resmi vinfastauto.id dan brosur resmi yang ditautkan ke `data/models.json` pada Langkah 2, diverifikasi, lalu di-seed di Langkah 3; nilai yang tidak dipublikasikan dibiarkan `null` dan dicatat di `data/SOURCES.md`.

### 7.2 Dealer

Dealer resmi dari `/dealer-locator` bila bisa diambil; minimal 3–5 dealer di kota berbeda (mis. Jakarta, Surabaya, Bandung) dengan jam operasional. Dealer yang tidak ada di sumber resmi dibuat dummy dan ditandai `sumber = 'dummy simulasi'`. Disimpan di `data/dealers.json` untuk verifikasi.

### 7.3 Dokumen RAG

Minimal 12 dokumen awal dari halaman resmi (9 model + harga + garansi + charging + FAQ + promo berjalan), isi harus berupa teks aktual dari sumber, `url_sumber` dan `tanggal_ambil` terisi. Dikumpulkan di `data/documents/` pada Langkah 2 dan diverifikasi sebelum chunking/seed. Tidak ada dokumen karangan.

### 7.4 Akun demo (dummy, untuk presentasi & dosen)

| Role | Email | Password | Catatan |
|---|---|---|---|
| admin | admin@demo.local | dari env `DEMO_ADMIN_PASSWORD` | — |
| sales | sales1@demo.local | dari env `DEMO_SALES1_PASSWORD` | dealer A |
| sales | sales2@demo.local | dari env `DEMO_SALES2_PASSWORD` | dealer B (uji isolasi) |
| pembeli | pembeli1@demo.local … pembeli3@demo.local | dari env `DEMO_PEMBELI_PASSWORD` | prospek contoh dengan skenario keraguan & minat berbeda |

Semua nama/email/telepon adalah dummy; dilarang memakai data pribadi asli. **Password demo dibaca dari `.env` saat seed** (`supabase.auth.admin.createUser`), tidak ditulis di README, PRD, kode, maupun commit. `.env.example` hanya memuat nama variabel dengan placeholder kosong. README hanya mencantumkan email akun demo dan petunjuk bahwa password diatur lewat `.env` (untuk demo, password disampaikan terpisah oleh pemilik proyek).

---

## 8. Kebutuhan non-fungsional

- **Mobile-first responsif** (360 px ke atas); nyaman di ponsel dan desktop.
- Rekomendasi tampil < 10 detik (skor instan, penjelasan LLM timeout 8 dtk + fallback).
- Chatbot: respons < 20 dtk; jika gagal, pesan error ramah + opsi coba lagi.
- **Keamanan:** API key & service role hanya di server; `.env` tidak di-commit (ada `.env.example`); validasi input dengan Zod di server; pembatasan role di server + RLS; rate limit sederhana untuk chat (mis. 20 pesan/jam/pengguna).
- **Privasi:** consent sebelum data dipakai untuk follow-up; tidak ada PII asli; halaman kebijakan singkat; admin hanya melihat data yang diperlukan.
- **Akurasi data:** harga & spesifikasi menyebut sumber + tanggal ambil; tampilkan "harga dapat berubah".
- **AI disclaimer:** "Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian."
- **Brand:** footer "VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi resmi VinFast. VinFast adalah merek milik VinFast Auto."
- **Bahasa:** seluruh UI Indonesia (istilah "charging" boleh).
- Aksesibilitas dasar: label form, kontras, fokus keyboard, `prefers-reduced-motion`.

---

## 9. Pengujian

### 9.1 Black-box (fungsional) — minimal skenario

| ID | Skenario | Hasil diharapkan |
|---|---|---|
| TC-01 | Login tiap role | Diarahkan ke halaman role masing-masing |
| TC-02 | Pembeli membuka `/admin` atau `/sales/*` | Ditolak (redirect + pesan) |
| TC-03 | Sales A membuka prospek / permintaan dealer B | Tidak tampil / ditolak |
| TC-04 | Rekomendasi dengan budget normal | ≤ 3 model, skor & alasan tampil, < 10 dtk |
| TC-05 | Budget di bawah semua harga | Pesan "tidak ada model yang sesuai", tanpa daftar model |
| TC-06 | Pertanyaan yang jawabannya ada di dokumen | Jawaban benar + sitasi sumber yang valid |
| TC-07 | Pertanyaan di luar dokumen (promo fiktif) | Jawaban `tidak_tahu`/ditolak + tawaran sales/booking |
| TC-08 | Booking jadwal yang sudah lewat | Ditolak dengan pesan jelas |
| TC-09 | Booking slot yang sudah terisi (aktif) | Ditolak; slot tidak bisa dipilih |
| TC-10 | Booking valid dengan consent | Status `diajukan`, `consent_followup = true` tanpa default DB, notifikasi `booking_baru` untuk sales, `concerns` terbentuk (kategori LLM + minat aturan) |
| TC-11 | Sales mengubah status `diajukan → dikonfirmasi` (lalu `selesai`) | Pembeli melihat status baru + notifikasi; `tingkat_minat` dihitung ulang dan tetap `tinggi` |
| TC-12 | Sales mencoba transisi tidak sah (`diajukan → selesai`) | Ditolak server |
| TC-13 | Pembeli tanpa consent chat | Data chat tidak muncul di prospek sales; tidak ada `concerns` dari chat |
| TC-14 | Admin CRUD model/dealer/dokumen | Tersimpan; dokumen baru langsung bisa dirujuk chatbot setelah indeks |
| TC-15 | Simulasi biaya (P2) | Angka konsisten dengan rumus & asumsi tampil |
| TC-16 | Klasifikasi dengan LLM gagal (simulasi error) | Prospek tetap tampil dengan status "belum terklasifikasi"/fallback; tingkat minat tetap terisi dari aturan; aplikasi tidak crash |
| TC-17 | Pembeli membatalkan booking `diajukan` | Status `batal`, notifikasi terkirim, slot kembali tersedia; `tingkat_minat` dihitung ulang: menjadi `rendah` bila tanpa `sales_requests`, tetap `sedang` bila punya `sales_requests` |
| TC-18 | "Minta dihubungi sales" tanpa memilih dealer | Ditolak validasi server (dealer wajib) |
| TC-19 | "Minta dihubungi sales" memilih dealer D + consent | Tersimpan di `sales_requests` dengan `dealer_id = D`; muncul di prospek sales D, tidak di sales dealer lain; notifikasi `permintaan_sales` ke sales D; `concerns` ter-upsert; `tingkat_minat = sedang` bila tidak ada booking aktif (dan `tinggi` bila ada booking `diajukan`/`dikonfirmasi`/`selesai`) |
| TC-20 | Variasi sinyal & perubahan status: booking `diajukan`/`dikonfirmasi`/`selesai`; semua booking `batal` tanpa request; booking `batal` + `sales_requests`; `sales_requests` saja; rekomendasi + chat ber-consent tanpa booking/request | `tingkat_minat` berurutan sesuai rubrik 5.4: `tinggi`, `rendah`, `sedang`, `sedang`, `rendah`; dihitung ulang tiap status booking berubah; tidak bergantung pada output LLM |
| TC-21 | Retrieval dengan ≥ 10 pertanyaan berbentuk kalimat tanya biasa (bahasa sehari-hari) | Chunk yang memuat jawaban muncul di top 5 untuk ≥ 80% pertanyaan; kata kunci digabung OR tanpa daftar stopword; peringkat `ts_rank` + `pg_trgm` |

Bukti (tanggal, hasil, screenshot) dicatat di lampiran laporan.

### 9.2 Evaluasi fitur AI (ringkas — detail di 5.2–5.4)

| Fitur | Data uji | Metrik | Ambang lulus |
|---|---|---|---|
| Retrieval RAG (leksikal) | ≥ 10 pertanyaan kalimat tanya biasa | Hit@5: chunk relevan ada di top 5 | ≥ 80% |
| Chatbot RAG | 30 pertanyaan (12 faktual, 8 sintesis, 10 luar dokumen) | Benar / Salah / Menolak | ≥ 80% benar pada 20 terjawab, ≥ 90% tolak tepat pada 10 luar dokumen, 0 karangan harga/promo/garansi |
| Klasifikasi kategori prospek (LLM) | 30 contoh berlabel manual | Akurasi kategori utama, macro-F1, exact match himpunan | Kategori utama ≥ 80%, macro-F1 ≥ 0,75 |
| Tingkat minat prospek (aturan kode) | 12 skenario sinyal & perubahan status booking (unit test) | Kesesuaian dengan rubrik 5.4 | 100% (12/12) |
| Penjelasan rekomendasi | 10 skenario | Kesesuaian dengan data | ≥ 9/10 tanpa pelanggaran fakta |

Skrip evaluasi disimpan di `scripts/` dan hasilnya (JSON + tabel ringkas) di `docs/evaluasi/`. Catat model LLM (`deepseek-flash`), tanggal, thinking mode (`disabled`), dan temperature.

---

## 10. KPI dan dampak bisnis

Semua angka KPI adalah **asumsi awal** yang harus diuji lewat wawancara/uji coba; statusnya ditandai jelas di laporan.

| KPI | Sebelum | Target | Dasar pengukuran |
|---|---|---|---|
| Waktu memilih model | 30 menit | 5 menit | Stopwatch pada 5–10 responden: tugas memilih model dengan cara lama vs aplikasi. Baseline 30 menit = asumsi riset manual; diukur ulang saat validasi |
| Pengunjung yang booking test drive | 3% | 8% | `booking_created ÷ pengunjung unik` per periode, dihitung dari tabel `events` (`page_view` dengan `anon_id`, `recommendation_completed`, `booking_created`). Baseline 3% = asumsi karena tidak ada data publik konversi test drive VinFast |
| Waktu menjawab pertanyaan | 1 hari | < 1 menit | `latency_ms` chat (pertanyaan → jawaban pertama) dan stopwatch; pembanding pengalaman tanya sales |

**KPI pendukung (opsional, untuk sales):** waktu sales mengidentifikasi prospek prioritas — sebelum: membaca ulang chat manual (asumsi 10–15 menit/prospek); sesudah: prospek sudah terurut & terklasifikasi (target < 1 menit). Diukur dengan stopwatch atau kuesioner sales.

**Definisi dashboard admin (P2):**
- Total pengunjung unik, pengguna terdaftar, rekomendasi dihitung, sesi chat, booking per status, permintaan "Minta dihubungi sales" per dealer.
- Konversi booking = `booking_created ÷ pengunjung unik` (funnel: pengunjung → selesai rekomendasi → booking).
- Distribusi kategori keraguan (dari `concerns`: hitungan per kategori utama & kategori lain; stacked per tingkat minat).
- Model paling diminati: top model di `recommendation_items` (rank 1) dan top model di `bookings`.
- Daftar pertanyaan chatbot yang `tidak_tahu`/`ditolak` (untuk admin menambah dokumen).
- Filter periode 7/30/90 hari.

---

## 11. Risiko, etika, dan privasi

| Risiko | Mitigasi |
|---|---|
| Jawaban AI salah / halusinasi | Wajib sitasi + validasi sitasi & angka + template "tidak tahu"; tampilkan sumber; arahkan ke sales untuk konfirmasi |
| Harga/promo kedaluwarsa | Tampilkan tanggal ambil; admin memperbarui dokumen; "harga dapat berubah" |
| Rekomendasi berat sebelah | Aplikasi hanya memuat VinFast — dinyatakan jelas; skor bukan prediksi |
| LLM gagal/timeout/biaya | Timeout, retry 1×, fallback template (rekomendasi), fallback kategori + aturan minat tetap berjalan (klasifikasi); batas `max_tokens`; log pemakaian token |
| Data pengguna disalahgunakan | Consent eksplisit; tanpa consent tidak masuk `concerns`/prospek; data dummy; RLS; akses sales hanya dealer sendiri (via booking / `sales_requests`) |
| Kebocoran API key / password demo | Hanya `.env` server; `.env.example` berisi placeholder; `.gitignore`; password demo tidak ditulis di README/repo |
| Keterbatasan sampel survei | Dinyatakan survei umum EV, bukan pelanggan VinFast; KPI ditandai asumsi |
| Baterai (P3) menyesatkan | Label bukan khusus VinFast, batasan dijelaskan, di luar skor keamanan |
| Identitas merek | Disclaimer di footer, halaman login, dan README |

---

## 12. Di luar cakupan

Motor listrik, pembayaran, kredit/cicilan, data kendaraan real-time, skor keamanan baterai, perbandingan dengan merek lain, integrasi WhatsApp/CRM, aplikasi mobile native, multi-bahasa.

---

## 13. Rencana pengerjaan & urutan prompt

Aturan: satu langkah = satu prompt → uji → perbaiki → commit → catat di `docs/agent-log.md` (prompt, ringkasan hasil, bug, perbaikan, commit hash).

### Aturan untuk AGENTS.md

- API key hanya di `.env`, tidak boleh di-commit; sediakan `.env.example` (placeholder); password akun demo dibaca dari `.env`.
- Jangan mengarang spesifikasi atau harga mobil; data resmi dikumpulkan ke `data/` dan menunggu verifikasi saya sebelum di-seed/dipakai; field tak tersedia = `null`.
- Semua panggilan DeepSeek memakai model dari env `DEEPSEEK_MODEL` (default `deepseek-flash`) dan **thinking mode dimatikan** (`thinking: {type: "disabled"}`).
- Satu fitur per langkah; jelaskan kode yang dibuat dan file yang diubah.
- Selalu validasi role & input di server; jangan hanya mengandalkan UI.
- Jalankan build/lint sebelum menyatakan langkah selesai; laporkan error apa adanya.
- Perbarui `docs/agent-log.md` tiap langkah; commit dengan pesan `feat(step-N): …`.
- Source of truth: `PRD.md`; jika implementasi menyimpang, perbarui PRD lebih dulu.

### Urutan prompt

**0. Inisialisasi repo & dokumen**
> "Baca PRD.md. Inisialisasi repo Git (branch main, .gitignore dengan .env, .env.example berisi nama variabel + placeholder: DEEPSEEK_API_KEY, DEEPSEEK_MODEL=deepseek-flash, Supabase, DEMO_*_PASSWORD). Jangan menulis kode aplikasi dulu. Buat AGENTS.md berisi stack, struktur folder, aturan di PRD bagian 13, dan konvensi commit. Buat docs/agent-log.md dengan format tabel: langkah, prompt, hasil, bug, perbaikan, commit. Commit PRD.md, AGENTS.md, dan docs/agent-log.md."

**1. Proyek Next.js + Supabase + skema**
> "Baca PRD.md bagian 6.3 (ERD v1.3) dan 6.4. Buat proyek Next.js (App Router, TypeScript, Tailwind). Buat migrasi SQL Supabase untuk semua tabel P1+P2 sesuai ERD v1.3 — termasuk enum, unique index booking, `sales_requests`, `tsvector` untuk document_chunks, tanpa kolom embedding, dan TANPA tabel `battery_sims` (P3 menyusul). Jangan seed data dulu. Jangan tampilkan kunci di kode. Uji koneksi, commit."

**2. Kumpulkan data mobil & dokumen resmi ke `data/` (gerbang verifikasi)**
> "Baca PRD.md bagian 1.5, 7.0-7.3. Buat folder `data/` berisi `models.json` (9 model: VF 3, VF e34, VF 5, VF 6 Eco, VF 6 Plus, VF 7 Eco, VF 7 Plus, VF MPV 7, Limo Green), `dealers.json`, `documents/*.md` (12-20 dokumen resmi), dan `SOURCES.md` (URL + tanggal ambil tiap data). Sumber hanya halaman resmi vinfastauto.id dan brosur resmi yang ditautkan di sana; jangan mengarang; field yang tidak tersedia = null dan dicatat. Jangan menulis ke database dan jangan lanjut ke seed. Tampilkan ringkasan isi `data/` untuk saya verifikasi."

**3. Seed database & akun demo (setelah data diverifikasi)**
> "Saya sudah memverifikasi `data/`. Baca data/ dan PRD.md bagian 7. Buat seed yang membaca `data/`: 9 model, dealer, dokumen + chunk (tanpa embedding), dan akun demo 3 role. Password akun demo dibaca dari env `DEMO_*_PASSWORD`; gagal dengan pesan jelas jika env kosong; jangan pernah menulis password di kode/README/log. Pastikan seed idempoten. Uji, commit."

**4. Login & pembatasan role**
> "Baca PRD.md bagian 3.1, 3.3, 6.4, 6.5. Buat autentikasi Supabase (daftar, masuk, keluar), middleware/server guard untuk tiga role, profil, RLS policy sesuai tabel di PRD (termasuk `sales_requests` dan `bookings.consent_followup` tanpa default), dan halaman kosong tiap role. Uji tiap role dan akses lintas role, commit."

**5. Rekomendasi model (skor + penjelasan LLM)**
> "Baca PRD.md bagian 5.1, 5.3, 4.2. Implementasikan modul lib/scoring persis rumus PRD (unit test untuk eligibility, tiap faktor, skor budget = 100 untuk kandidat, tie-breaker harga termurah, budget di bawah semua harga, data null). Buat lib/ai provider DeepSeek: model dari env `DEEPSEEK_MODEL` (default `deepseek-flash`), thinking dimatikan (`thinking: {type: 'disabled'}`), JSON mode. Buat halaman /rekomendasi: form, hasil maks 3 model dengan skor faktor, flag, alasan LLM dengan timeout 8 dtk dan fallback template, simpan ke recommendations + recommendation_items. Uji termasuk budget di bawah semua harga, commit."

**6. Chatbot RAG**
> "Baca PRD.md bagian 5.2, 6.3. Buat chunking dokumen (scripts reindex) dan retrieval leksikal: kata kunci pertanyaan digabung OR tanpa daftar stopword, peringkat ts_rank + pg_trgm, top 5 dengan ambang; uji dengan kalimat tanya biasa. Buat halaman /chat: sesi, consent checkbox, panggilan DeepSeek (deepseek-flash, thinking disabled) dengan prompt sistem PRD, validasi sitasi & angka, template tidak tahu, simpan chat_messages dengan sumber dan kategori_jawaban. Buat dialog 'Minta dihubungi sales' yang wajib memilih dealer + consent, simpan ke sales_requests, dan kirim notifikasi permintaan_sales ke sales dealer tsb. Untuk klasifikasi, HANYA siapkan stub kosong `klasifikasiProspek()` di lib/ai/classification.ts yang mengembalikan null — jangan implementasikan klasifikasi LLM/minat di langkah ini. Uji pertanyaan dalam dan luar dokumen serta permintaan tanpa dealer, commit."

**7. Booking, status, notifikasi**
> "Baca PRD.md bagian 4.2 (booking & notifikasi). Buat /booking dan /booking/[id]: form dealer/tanggal/slot, validasi masa lalu & jam operasional, unique slot, consent wajib (consent_followup diisi server, tanpa default DB). Buat transisi status di server sesuai tabel, booking_status_history, notifikasi untuk pembeli & sales, halaman /notifikasi dengan polling 30 dtk. Setiap booking dibuat atau statusnya berubah, panggil fungsi `recomputeTingkatMinat(userId)` (boleh stub dulu; aturan implementasinya di Langkah 8). Uji semua skenario booking, commit."

**8. Klasifikasi prospek & halaman sales**
> "Baca PRD.md bagian 5.4 dan fitur prospek di 4.2. Ganti stub `klasifikasiProspek()` dari Langkah 6 dengan implementasi penuh: LLM (JSON mode, validasi Zod, retry 1×) hanya untuk kategori_utama, kategori_lain, alasan, confidence. tingkat_minat dihitung aturan kode: tinggi jika ada booking diajukan/dikonfirmasi/selesai; sedang jika tidak tinggi dan ada sales_requests (status apa pun); rendah selain itu — rekomendasi dan chat tidak memengaruhi minat. Hitung ulang tingkat_minat setiap status booking berubah dan saat sales_requests dibuat (implementasikan recomputeTingkatMinat). Pemicu klasifikasi: booking dibuat atau sales_requests dibuat. Fallback: kategori lainnya + minat tetap dari aturan. Upsert ke concerns. Buat /sales/prospek, /sales/prospek/[id], /sales/booking dengan RLS: hanya dealer sendiri, ber-consent, dan terhubung lewat booking atau sales_requests; sales bisa tandai permintaan ditindaklanjuti. Uji isolasi antar dealer, permintaan tanpa consent, perubahan status booking (diajukan/dikonfirmasi/selesai/batal), dan aturan minat, commit."

**9. Dashboard admin, CRUD data, simulasi biaya**
> "Baca PRD.md bagian 4.2 (admin), 5.5, 10. Buat /admin dengan KPI & grafik dari data, CRUD models/dealers/documents (simpan dokumen memicu chunk+indeks), kelola users/role. Buat /simulasi-biaya dengan rumus & asumsi editable. Buat pencatatan events funnel. Uji, commit."

**10. Evaluasi fitur AI**
> "Baca PRD.md bagian 9.2. Buat scripts/evaluasi-retrieval (≥ 10 pertanyaan berbentuk kalimat tanya biasa, ukur Hit@5), scripts/evaluasi-chatbot (30 pertanyaan: 12 faktual, 8 sintesis, 10 luar dokumen), scripts/evaluasi-klasifikasi (30 contoh berlabel untuk kategori; LLM hanya dievaluasi pada kategori_utama, kategori_lain, alasan), unit test 12 skenario aturan tingkat_minat termasuk hitung ulang saat status booking berubah, serta 10 skenario evaluasi penjelasan. Jalankan, simpan hasil mentah JSON + ringkasan markdown di docs/evaluasi/. Catat model deepseek-flash, tanggal, thinking disabled, temperature. Jangan mengubah data uji setelah melihat hasil. Laporkan metrik dan bandingkan dengan ambang lulus, commit."

**11. Polish UI, keamanan, pengujian akhir**
> "Baca PRD.md bagian 8 dan 9.1. Rapikan UI mobile-first (termasuk disclaimer footer, AI disclaimer, tanggal ambil harga), terapkan rate limit chat, cek semua aturan server-side, jalankan seluruh TC-01…TC-21 dan catat hasil di docs/pengujian.md. Perbaiki bug, commit."

**12. Deploy & README**
> "Baca PRD.md bagian 14. Deploy ke Vercel, pastikan environment variables di dashboard Vercel (bukan di repo), jalankan migrasi & seed di Supabase produksi, uji smoke test online. Tulis README: deskripsi, arsitektur singkat, petunjuk instalasi lokal, email akun demo + petunjuk bahwa password diatur lewat `.env` (tanpa menulis password), URL deploy, disclaimer merek. Commit."

**13. P3 — simulasi kesehatan baterai (hanya jika P1+P2 lulus uji)**
> "Baca PRD.md bagian 5.6. Buat migrasi tabel battery_sims (migrasi terpisah), halaman /simulasi-baterai dengan grafik SOH 8 tahun, simpan ke battery_sims, tampilkan disclaimer keterbatasan. Uji, commit."

---

## 14. Luaran UAS & pemetaan rubrik

| Luaran UAS | Wujud di proyek |
|---|---|
| Laporan PDF 15 halaman | 5 halaman laporan (pendahuluan, analisis & kebutuhan, perancangan, implementasi dengan agent, dampak bisnis & kesimpulan) + 10 halaman screenshot tiap halaman aplikasi dengan penjelasan (fungsi, role, cara pakai, kaitan dengan masalah; untuk fitur AI contoh input & output) |
| Source code | Repo GitHub/GitLab dengan riwayat commit per langkah |
| Aplikasi dapat diakses | URL Vercel + petunjuk instalasi lokal & email akun demo di README |
| Log coding agent | `docs/agent-log.md` + tangkapan prompt penting; termasuk bug & perbaikannya |
| Slide presentasi | PDF/PPTX: masalah, solusi, arsitektur, demo, KPI, peran agent |
| Lampiran laporan | Log agent, tabel pengujian fungsional (TC-01…TC-21), hasil evaluasi AI, daftar pustaka |

Pemetaan rubrik: analisis masalah (15%) → bagian 1; kebutuhan & perancangan (15%) → bagian 3, 4, 6; fungsionalitas (25%) → P1+P2; fitur AI (15%) → bagian 5 + hasil evaluasi; pemanfaatan coding agent (10%) → log & commit; dampak bisnis & KPI (10%) → bagian 10; presentasi & demo (10%) → akun demo + README + slide. Nilai tambah: deploy online, UI/UX baik, validasi pengguna nyata (wawancara 5–10 responden untuk KPI).

---

## 15. Item yang perlu disiapkan sebelum/di Langkah 0–3

- [ ] API key DeepSeek + isi `.env`: `DEEPSEEK_API_KEY`, `DEEPSEEK_MODEL=deepseek-flash`, `DEMO_ADMIN_PASSWORD`, `DEMO_SALES1_PASSWORD`, `DEMO_SALES2_PASSWORD`, `DEMO_PEMBELI_PASSWORD`.
- [ ] Akun/proyek Supabase (URL, anon key, service role key).
- [ ] Repo GitHub/GitLab (publik atau akses dosen) + akun Vercel.
- [ ] Data 9 model dari vinfastauto.id — dikumpulkan ke `data/models.json` pada Langkah 2, lalu **Anda verifikasi** sebelum seed Langkah 3.
- [ ] Teks 12–20 dokumen resmi untuk RAG — dikumpulkan ke `data/documents/` pada Langkah 2 untuk verifikasi.
- [ ] Konfirmasi daftar dealer di `data/dealers.json`: dari dealer locator atau dummy berlabel simulasi.
- [ ] Rencana wawancara 5–10 calon pembeli untuk memvalidasi KPI (setelah aplikasi jalan).
