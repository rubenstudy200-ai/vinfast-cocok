# Lampiran — Log Coding VinFast Cocok

Dokumen ini merangkum prompt penting, hasil, perbaikan/bug, dan commit selama pengembangan aplikasi **VinFast Cocok** untuk dilampirkan pada laporan.

- **Proyek**: VinFast Cocok — sistem informasi pemilihan mobil listrik VinFast untuk pasar Indonesia
- **Stack**: Next.js 16 (App Router, TypeScript), Tailwind CSS, Supabase (Postgres, Auth, RLS), DeepSeek (`deepseek-flash`), Zod, Vercel
- **Repo**: `https://github.com/rubenstudy200-ai/vinfast-cocok` (branch `main`)
- **Production**: `https://vinfast-cocok.vercel.app`
- **Status pengujian terakhir**: `npm run typecheck` lulus, `npm run lint` lulus, `npm test` **243/243 test lulus (13 file)**, `npm run build` lulus
- **Periode log**: Step 0 sampai iterasi UI/perbaikan terakhir (commit `be41294`)

---

## 1. Pengembangan Inti (Step 0–12)

| Tahap | Prompt penting | Hasil | Bug / Perbaikan | Commit |
|---|---|---|---|---|
| Step 0–1 | Inisialisasi proyek sesuai PRD dan AGENTS.md; scaffold Next.js, skema Supabase, data awal | Repo, `AGENTS.md`, `PRD.md`, scaffold Next.js 16 + TypeScript + Tailwind, migrasi tabel inti P1+P2 + RLS, data dummy model/dealer/dokumen | - | `470c730`, `e73d1b9` |
| Step 4 | Autentikasi dan pembatasan halaman per role | Supabase Auth (daftar, masuk, keluar), guard role di `proxy.ts` dan `lib/auth/server.ts`, halaman per role (`pembeli`, `sales`, `admin`) | - | `4e2f84f` |
| Step 5 | Rekomendasi model dengan skor aturan PRD dan penjelasan LLM | `lib/scoring/` (4 faktor berbobot, eligibility budget, tie-breaker), penjelasan LLM dengan timeout 8 dtk + fallback template, simpan `recommendations` + `recommendation_items`, API `/api/recommendations` | Perbaikan nama properti `baterai_kwh` pada skor daya, cast TypeScript, salah hitung ekspektasi test tie-breaker, format desimal daya efektif 2 angka | `928fdfb` |
| Step 6 | Chatbot RAG leksikal dari tabel `documents`; wajib sitasi dan menolak jika tidak ada dasar | Provider DeepSeek (`thinking: disabled`), chunking per heading (maks 500 kata, overlap 60), retrieval OR `simple` + `pg_trgm`, top 5, validasi sitasi `[S1]`–`[S5]` dan angka, regenerate 1× → template `tidak_tahu`, penolakan di luar topik, rate limit 20 pesan/jam, API chat + sales request, halaman `/chat` | Regex angka rupiah menangkap koma kalimat; ambang skor awal 0.05 terlalu tinggi (diturunkan ke 0.02); PGlite tidak punya operator `pg_trgm.%` (filter dipindah ke TS) | `2baff95` |
| Step 7 | Booking test drive, validasi jadwal/slot, consent wajib, transisi status server, notifikasi | Slot 60 menit dari jam dealer (WIB), tolak masa lalu, slot unik `23505` → 409, matriks transisi status per role, riwayat status + notifikasi, API booking/slots/status/notifikasi, halaman `/booking`, `/booking/[id]`, `/sales/booking`, `/notifikasi`, badge unread + polling 30 dtk | Lint `set-state-in-effect` pada pemuatan slot; refresh slot setelah booking sukses tidak terpicu; perbaikan dengan `loadSlots` + nomor urut request | `4729e7f` |
| Step 8 | Klasifikasi prospek dan halaman prospek sales | Aturan `tingkat_minat` deterministik, klasifikasi LLM 5 kategori keraguan + validasi Zod + retry 1× + fallback `fallback-rule-v1`, dipicu async via `after()`, API follow-up & reclassify, halaman `/sales/prospek` dan detail prospek dengan isolasi dealer | - | `7e8d35e` |
| Step 9 | Dashboard admin, CRUD data, simulasi biaya | Dashboard KPI + funnel + grafik + filter periode 7/30/90 hari; CRUD model/dealer/dokumen/pengguna + API admin; simpan dokumen memicu chunk + indeks ulang; `/simulasi-biaya` dengan rumus PRD; events funnel (`page_view`, `recommendation_completed`, `booking_created`) | Lint parameter tak terpakai; skema jam dealer menolak format satu digit; tautan admin ke halaman sales diperbaiki | `dd38af7` |
| Step 10 | Skrip evaluasi chatbot 30 pertanyaan dan klasifikasi 30 contoh | Dataset evaluasi, logika rubrik + ambang PRD, skrip `npm run evaluasi:chatbot` dan `npm run evaluasi:klasifikasi` dengan `--dry-run`, output `docs/evaluasi/` | - | `187ad76` |
| Step 12 | Deploy Vercel dan README | Repo GitHub + proyek Vercel terhubung, environment production diisi via CLI tanpa menampilkan rahasia, deploy production `https://vinfast-cocok.vercel.app`, README lengkap | - | `d64740b`, `9cf5956` |

---

## 2. Iterasi Desain dan Fitur UI

### 2.1 Redesign tampilan dan identitas visual

| Prompt penting | Hasil | Perbaikan | Commit |
|---|---|---|---|
| Redesign aplikasi dengan referensi Porsche/Geely/VinFast; kunci selalu light mode; customer view ringkas | Design system baru (`app/globals.css`), font Barlow/Inter lalu diganti **Titillium Web**, palet off-white `#F7F8FA` + aksen biru `#1D4ED8`, 17 foto resmi VinFast di `public/images/vinfast/`, landing & auth baru | Peringatan lint `<img>` ditangani; `prefers-color-scheme: dark` dihapus agar selalu light mode | `8061e14`, `5f8225b`, `6d6b0c5` |
| Hero video fullscreen di customer view dengan headline “Temukan mobil VinFast yang cocok untuk mu” | Hero video native (tanpa player YouTube), loop 13 dtk, poster fallback, tombol CTA; header overlay di atas hero; logo resmi VinFast di header/auth/favicon; headline kapital tidak bold; teks disclaimer hero & footer dirapikan | Overlay/play button YouTube dihilangkan dengan `<video>` native; video ditranscode 720p (3,68 MB → 1,48 MB); header dipindah ke dalam AppShell di atas hero; perbaikan `data-scroll-behavior` | `b09c114`, `4111b8f`, `7a5aad8`, `e11cea5`, `5367e5c` |
| Header & navigasi: menu Rekomendasi → Simulasi Biaya → Booking Test Drive; tombol Masuk/Keluar seragam; inbox di header | 3 halaman pembeli terpisah (`/rekomendasi`, `/simulasi-biaya`, `/booking`), menu header inline desktop + baris geser mobile, ikon inbox dengan badge unread, penanda menu aktif netral | Urutan menu disesuaikan; heading ganda dihapus; link lama diperbarui | `c58bd42`, `02faecd`, `6aac5f2`, `cba4a0c` |

### 2.2 Autentikasi dan akses tamu

| Prompt penting | Hasil | Perbaikan | Commit |
|---|---|---|---|
| Login/daftar jadi pop-up modal di atas halaman; tamu boleh membuka beranda, rekomendasi, simulasi biaya, booking | `LoginModal` dengan event `login:open`; halaman `/booking` tetap dirender untuk tamu dengan `GuestLoginGate`; `/masuk` mengarahkan `next=/booking` kembali ke `/booking`; 3 akun demo (Admin, Sales, Customer) | Perbaikan redirect setelah login; tombol Masuk disamakan gayanya dengan Keluar; pemisah “atau masuk manual” dihapus | `84d537a`, `4095a01`, `0afdceb`, `3bcd213`, `c1b7c7a` |

### 2.3 Halaman rekomendasi

| Prompt penting | Hasil | Perbaikan | Commit |
|---|---|---|---|
| Rekomendasi bertahap: pilih model → form → hasil; kartu hasil menyamping; penjelasan cukup poin kuat | Stepper 3 tahap dengan progress bar garis, slider budget, kartu hasil dengan foto mengambang + skor besar + chip spesifikasi, tombol hasil ke simulasi biaya, penjelasan LLM maksimal 3 poin kuat | Judul & subjudul halaman ditengahkan; teks tambahan di hasil dihapus; box hasil dikembalikan ke border semula sesuai permintaan | `0563a4a`, `0f5aea1`, `0864017`, `5063500`, `b24808b`, `5de1a45`, `c1b7c7a`, `8c14f43` |

### 2.4 Booking test drive

| Prompt penting | Hasil | Perbaikan | Commit |
|---|---|---|---|
| Layout booking baru dengan kartu model bergambar; form lebih compact tanpa box; field Nama & Telepon wajib; strip model bisa swipe/drag 1:1 | Kartu model radio bergambar, field label mengambang, pilihan kota/dealer, tanggal & slot; strip model tanpa scrollbar dengan pointer drag/swipe + wheel lerp; `catatan` dihapus; `nama` & `telepon` disimpan ke profil saat booking | Overflow horizontal diperbaiki (`min-w-0 max-w-full`, ringkasan form flex); `setPointerCapture` dipindah setelah drag >5px agar klik/tap tetap memilih model; nomor telepon wajib; tombol aksi daftar booking rata kanan | `ce16c5b`, `907c531`, `64e3d0c`, `c3caa3b`, `35bbba3`, `767bbfb`, `c1b7c7a` |

### 2.5 Chatbot RAG

| Prompt penting | Hasil | Perbaikan | Commit |
|---|---|---|---|
| Perluas cakupan chatbot, persona sales ramah, jadikan ikon mengambang; alur Welcome → Percakapan → Chat; menu ⋯ untuk hapus riwayat | Normalisasi query + rerank + dokumen baru, smalltalk, `FloatingChat` 400px ↔ 760px, halaman welcome ringkas, daftar percakapan, tampilan chat modern (bubble, sumber, saran pertanyaan), menu “Hapus riwayat chat” dengan `DELETE /api/chat/sessions` | Panel transparan diganti solid; input tanpa focus ring; badge “Berdasarkan dokumen” dan kotak “Sumber (N)” dihapus sesuai permintaan; chatbot tamu disamakan dengan welcome saat login (hapus header chevron, latar `#f7f8fa`, tombol masuk biru) | `f26c9a0`, `b33d5f8`, `ba01a37`, `2afeb1e`, `af5bf60`, `13aeaae`, `8e5644b`, `120b0c9` |

### 2.6 Admin dan sales

| Prompt penting | Hasil | Perbaikan | Commit |
|---|---|---|---|
| Sidebar admin/sales tanpa header atas: logo atas, menu berikon, Keluar bawah; dashboard admin mengikuti referensi; semua halaman admin konsisten | `AppShell` sidebar sticky desktop + subnav mobile, dashboard KPI/ikon/donut/bar chart, gaya bersama `components/admin/admin-ui.tsx`, halaman models/dealers/documents/users dirombak tanpa mengubah query/data/CRUD | Garis pembatas di bawah logo sidebar dihapus; teks menu aktif jadi hitam dengan box tetap biru; daftar model/dealer/dokumen diringkas (metadata/badge/preview dihapus), tombol Ubah menggulir mulus ke form, tombol daftar rata kanan, telepon dealer di bawah alamat, judul dokumen center vertikal, form role/dealer pengguna dihapus, search bar di dealer/dokumen/pengguna | `e4aa98c`, `ecc2813`, `1d934db`, `be41294`, `ef44aa9`, `89a7b97`, `3d42a63`, `10db5bc`, `1288b64`, `142d087`, `b119eb2` |
| Semua box putih memakai bayangan lembut tanpa border tebal | `.vf-card` dan kartu di seluruh halaman memakai `rounded-2xl bg-white shadow-[0_2px_10px_rgba(16,24,40,0.04)]` | Login, pilihan model booking, dan box hasil rekomendasi dikembalikan ke tampilan semula sesuai permintaan | `3743bd9`, `a1d6b42`, `8c14f43` |

### 2.7 Performa dan navigasi

| Prompt penting | Hasil | Perbaikan | Commit |
|---|---|---|---|
| Kenapa loading aplikasi lama saat pindah halaman atau melakukan aksi? | Diagnosis: auth berlapis (proxy + layout = ±4 round-trip Supabase/request), admin/sales belum punya `loading.tsx`, mode dev meng-compile route saat pertama dibuka. Perbaikan: cache katalog 5 menit, streaming loader chat/inbox, skeleton pembeli, `proxy.ts` cukup refresh sesi + tolak tamu (role dicek di server layout), tambah `loading.tsx` admin/sales/notifikasi | `getClaims()` menggantikan verifikasi jaringan berulang; query chat/booking diparalelkan; gambar model dikonversi WebP 900px dan poster hero 1920px; proxy mengecualikan aset video/font | `1ae8cf8`, `ce3ad29`, `dccfc37`, `ebd5119` |

### 2.8 Data dan konten

| Prompt penting | Hasil | Perbaikan | Commit |
|---|---|---|---|
| Lengkapi data dari sumber resmi, ganti dealer dummy dengan dealer nyata, impor 12 dokumen RAG resmi | Daya AC & jumlah kursi dilengkapi dari sumber resmi; 4 dealer nyata termasuk Denpasar; 12 dokumen Markdown resmi diimpor (50 chunk terindeks) + skrip `npm run import:documents`; 15 dokumen / 66 chunk aktif | Field kosong tetap `null` dan ditampilkan “data belum tersedia”; sumber & tanggal ambil dicatat | `d0991a6`, `55fc0ef`, `1eeefaa`, `5786fec` |

---

## 3. Ringkasan Bug dan Perbaikan Penting

1. **Skor daya rekomendasi selalu netral** — properti `params.baterai_kwh` salah nama; diperbaiki menjadi `bateraiKwh` + test regresi.
2. **Regex angka rupiah RAG** — koma akhir kalimat tertangkap sebagai bagian angka; regex dibersihkan dan ditambah test.
3. **Ambang relevansi RAG** — `RAG_MIN_SCORE` awal 0.05 membuang chunk relevan; diturunkan ke 0.02 dan dikalibrasi.
4. **Pilihan model booking tidak bisa diklik** — pointer capture mengambil alih event sebelum click; `setPointerCapture` dipindah ke setelah ambang drag 5px.
5. **Overflow horizontal halaman booking** — track grid dipaksa melebar oleh strip model; form diubah ke flex column + `min-w-0 max-w-full`.
6. **Navigasi terasa lambat** — round-trip auth ganda di proxy dan layout dikurangi; halaman admin/sales/notifikasi diberi skeleton `loading.tsx`.
7. **Tombol Ubah terasa tidak bekerja** — form edit muncul di atas daftar sehingga tidak terlihat saat halaman tergulir; ditambahkan `scrollIntoView` ke panel form (model, dealer, dokumen) dan sudah diverifikasi di browser.
8. **Lint `react-hooks/set-state-in-effect`** — pemuatan slot booking dan pembukaan panel chat dipindah ke handler/event listener.
9. **Build gagal setelah menambah search bar** — `ADMIN_INPUT` belum diimpor di `users-manager.tsx`; diperbaiki di commit `76e0b43` dan build diverifikasi ulang.
10. **Kuota deploy Vercel** — deploy manual sempat terkena batas harian gratis (`api-deployments-free-per-day`); commit tetap di-push ke GitHub. Deployment production sukses terakhir pada commit `ebd5119`.

---

## 4. Verifikasi

- Setiap iterasi diuji dengan `npm run typecheck`, `npm run lint`, `npm test` (akhir: 243/243 lulus, 13 file), dan `npm run build`.
- Audit visual menggunakan browser otomatis (desktop 1440px dan mobile) dengan screenshot tersimpan di `docs/audit/` (mis. `soft-*.png`, `admin-*.png`, `chat-*.png`, `inbox-*.png`).
- Evaluasi chatbot live 30 pertanyaan tersimpan di `docs/evaluasi/evaluasi-chatbot.{json,md}`.
- Deploy production: `https://vinfast-cocok.vercel.app`.

---

## 5. Daftar Commit Utama

```text
470c730 feat(step-0): inisialisasi repo, AGENTS.md, dan log agent
e73d1b9 feat(step-1): scaffold Next.js, skema Supabase, dan data dummy
4e2f84f feat(step-4): autentikasi dan pembatasan halaman per role
928fdfb feat(step-5): rekomendasi model berbasis skor aturan dengan penjelasan LLM
2baff95 feat(step-6): chatbot RAG leksikal dengan sitasi dan penolakan tanpa dasar
4729e7f feat(step-7): booking test drive, transisi status, dan notifikasi
7e8d35e feat(step-8): klasifikasi prospek dan halaman prospek sales
dd38af7 feat(step-9): dashboard admin, CRUD data, dan simulasi biaya
187ad76 feat(step-10): skrip evaluasi chatbot 30 pertanyaan dan klasifikasi 30 contoh
d64740b docs(step-12): README dan persiapan deploy
9cf5956 docs(step-12): perbarui URL deploy dan catat hasil deploy Vercel
8061e14 feat(ui): redesign Electric Showroom ala Porsche, Geely, dan VinFast
5f8225b fix(ui): kunci tampilan selalu light mode
b09c114 feat(ui): hero video customer view dan audit desain ala Porsche/Apple
6d6b0c5 feat(ui): ubah typeface aplikasi menjadi Titillium Web ala Porsche
e11cea5 feat(ui): gunakan logo VinFast pada header, auth, footer, dan favicon
3743bd9 feat(ui): semua box putih memakai bayangan lembut tanpa border tebal
ebd5119 perf(nav): kurangi round-trip auth di proxy dan tambah skeleton loading admin/sales/notifikasi
8e5644b fix(chat): hapus badge Berdasarkan dokumen dan kotak Sumber
120b0c9 fix(chat): samakan tampilan chatbot tamu dengan welcome saat login
a1d6b42 fix(ui): kembalikan tampilan login dan pilihan model booking seperti semula
8c14f43 fix(ui): kembalikan tampilan box hasil rekomendasi seperti semula
c1b7c7a fix(ui): tengahkan judul halaman pembeli dan hapus pemisah login manual
ef44aa9 fix(admin): ringkas daftar model dan pastikan tombol Ubah menggulir ke form
89a7b97 fix(admin): ringkas deskripsi dealer dan pastikan tombol Ubah membuka form
3d42a63 fix(admin): ringkas daftar dokumen dan ratakan tombol daftar ke kanan
10db5bc fix(admin): hapus form role/dealer dan info role redundan di daftar pengguna
1288b64 fix(admin): tampilkan nomor telepon dealer di bawah alamat
142d087 fix(admin): pusatkan judul dokumen secara vertikal dengan tombol
b119eb2 feat(admin): tambah pencarian nama di daftar dealer, dokumen, dan pengguna
76e0b43 fix(admin): impor ADMIN_INPUT untuk pencarian pengguna
be41294 fix(ui): hapus garis pembatas logo sidebar dan teks menu aktif jadi hitam
```
