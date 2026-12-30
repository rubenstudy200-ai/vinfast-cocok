# AGENTS.md — VinFast Cocok

Panduan kerja untuk coding agent. **Source of truth: `PRD.md` (v1.3).** Jika implementasi perlu menyimpang dari PRD, perbarui `PRD.md` lebih dulu dan catat di `docs/agent-log.md`.

Proyek: **VinFast Cocok** — sistem informasi pemilihan mobil listrik VinFast untuk pasar Indonesia (proyek UAS AI dalam Bisnis, Opsi A). Fitur inti: rekomendasi model berbasis aturan + penjelasan LLM yang beralasan, chatbot RAG leksikal dengan sitasi, booking test drive, klasifikasi keraguan prospek, dan dashboard sales/admin.

---

## 1. Stack

| Lapisan | Teknologi | Catatan |
|---|---|---|
| Framework | **Next.js (App Router, TypeScript)** | Server Components default; server action / route handler untuk logika sensitif |
| Styling | **Tailwind CSS** | Mobile-first, responsif 360 px ke atas |
| Database & Auth | **Supabase** (Postgres, Auth email/password, RLS) | Semua tabel P1+P2 ada di PRD bagian 6.3–6.4; `battery_sims` belum dibuat (P3) |
| AI | **DeepSeek** `deepseek-flash` via endpoint OpenAI-compatible `https://api.deepseek.com` | Nama model dari env `DEEPSEEK_MODEL` (default `deepseek-flash`); **thinking dimatikan**: `thinking: { type: "disabled" }`; JSON mode untuk klasifikasi |
| RAG | **Leksikal murni** — Postgres full-text (`simple`) + `pg_trgm` | **Tanpa embedding** dan tanpa kolom vektor; tanpa daftar stopword; kata kunci digabung OR; ranking `ts_rank` + `pg_trgm` |
| Validasi | **Zod** | Validasi input & output LLM di server |
| Deploy | **Vercel** | Env var di dashboard Vercel, bukan di repo |
| Bahasa | Indonesia | Seluruh UI dan dokumentasi berbahasa Indonesia |

**Yang dihitung aturan kode (bukan LLM):** skor rekomendasi, simulasi biaya, simulasi baterai (P3), dan `tingkat_minat` prospek. **LLM hanya** menjawab (chatbot RAG), menjelaskan rekomendasi, dan mengelompokkan kategori keraguan.

---

## 2. Struktur folder

Target struktur (sesuai PRD bagian 6.2). Folder aplikasi dibuat mulai Langkah 1.

```
data/                    # bahan seed — SUDAH diverifikasi user (boleh diperbaiki menyusul)
  models.json            # 9 model: VF 3, VF 5 Eco, VF e34, VF 6 Eco/Plus, VF 7 Eco/Plus, Limo Green, VF MPV 7
  dealers.json           # dealer resmi atau dummy berlabel simulasi
  documents/*.md         # 12–20 dokumen resmi, 1 file Markdown per dokumen + front matter
  SOURCES.md             # daftar URL sumber, tanggal ambil, field null, konflik antar sumber
supabase/
  migrations/            # migrasi SQL (saat ini: car_models; P1+P2 menyusul di Langkah 1)
  seed/                  # skrip seed (Langkah 3)
app/
  (auth)/masuk, daftar
  (pembeli)/             # /, rekomendasi, chat, simulasi-biaya, booking, booking/[id], notifikasi, profil
  sales/prospek, sales/prospek/[id], sales/booking
  admin/                 # dashboard, models, dealers, documents, users
  api/                   # route handler bila perlu (chat, rekomendasi, klasifikasi, dll.)
components/              # komponen UI reusable
lib/
  ai/                    # provider abstrak chat() / chatJSON(); klasifikasiProspek() (stub di Langkah 6, penuh di Langkah 8)
  scoring/               # skor rekomendasi (aturan)
  rag/                   # chunking, retrieval leksikal, validasi sitasi & angka
  supabase/              # client browser (anon) & server (service role hanya di server)
  validasi/              # skema Zod
  utils/
scripts/                 # reindex, seed, evaluasi-retrieval, evaluasi-chatbot, evaluasi-klasifikasi
docs/
  agent-log.md           # log tiap langkah
  wireframe.md
  pengujian.md
  evaluasi/              # hasil mentah JSON + ringkasan markdown
  policies/              # (bila perlu) dokumen kebijakan privasi
PRD.md  AGENTS.md  README.md  .env.example  .gitignore
```

**Status saat ini (akhir Langkah 10 sebagian; skrip evaluasi chatbot 30 pertanyaan & klasifikasi 30 contoh selesai, evaluasi retrieval & 10 skenario penjelasan rekomendasi belum; Langkah 11 polish/pengujian akhir & 13 P3 opsional belum; deploy Vercel production selesai di https://vinfast-cocok.vercel.app (repo GitHub rubenstudy200-ai/vinfast-cocok)):** scaffold Next.js 16 + `lib/supabase/` + migrasi `car_models`, skema inti P1+P2 + RLS, dan migrasi RAG `20261229000300_rag_retrieval.sql`; data dummy & skrip seed (kini ikut reindex chunk dokumen) + `npm run reindex`; autentikasi Supabase (daftar, masuk, keluar) + guard role di `proxy.ts` dan `lib/auth/server.ts`; profil pembeli fungsional; **rekomendasi model** (`/rekomendasi`, `POST /api/recommendations`): skor aturan murni di `lib/scoring/` (4 faktor berbobot, eligibility budget, tie-breaker, fallback data null), penjelasan LLM `lib/ai/recommendation-explanation.ts` (timeout 8 dtk, fallback template, simpan `recommendations` + `recommendation_items`); **chatbot RAG leksikal** (`/chat`, `POST /api/chat`, `GET /api/chat/sessions/[id]`, `POST /api/chat/sales-request`) dengan chunking per heading, retrieval OR `simple` + `pg_trgm` via RPC, sitasi wajib `[S1]`-`[S5]`, validasi angka, regenerate 1x -> template `tidak_tahu`, penolakan di luar topik, rate limit 20 pesan/jam, consent opsional, dan dialog "Minta dihubungi sales"; provider DeepSeek (`lib/ai/provider.ts`); **booking test drive** (`/booking`, `/booking/[id]`, `/sales/booking`): modul murni `lib/booking/` (slot 60 menit dari jam dealer, WIB, validasi masa lalu, matriks transisi status per role, schema Zod, notifikasi), API `POST /api/bookings`, `GET /api/bookings/slots`, `POST /api/bookings/[id]/status`; **notifikasi** (`/notifikasi`, `GET /api/notifications`, `GET /api/notifications/unread-count`, `POST /api/notifications/[id]/read`, `POST /api/notifications/read-all`) dengan badge belum dibaca + polling 30 dtk di `NavLinks`/`AppShell`; **klasifikasi prospek & halaman sales** (`lib/prospects/rules.ts` aturan `tingkat_minat`, `lib/ai/classification-core.ts` + `lib/ai/classification.ts` implementasi penuh `klasifikasiProspek` dan `recomputeTingkatMinat` dengan retry 1x + fallback `fallback-rule-v1`, dipicu async via `after()` saat booking dibuat/sales_requests dibuat dan recompute saat status booking berubah; `/sales/prospek`, `/sales/prospek/[id]`, API `POST /api/sales-requests/[id]/follow-up`, `POST /api/sales/prospek/[id]/reclassify`, isolasi dealer via RLS + validasi server); **dashboard admin, CRUD data, simulasi biaya** (`/admin` KPI & grafik funnel/keraguan/model/pertanyaan tak terjawab + filter periode 7/30/90 hari; `/admin/models`, `/admin/dealers`, `/admin/documents` dengan simpan dokumen memicu chunk+indeks ulang, `/admin/users` kelola role & dealer dengan guard admin terakhir; API `/api/admin/*`; `/simulasi-biaya` + `lib/simulation/cost.ts` rumus PRD 5.5 asumsi editable; events funnel `page_view` via `VisitTracker` + `POST /api/events`, `recommendation_completed`, `booking_created` via `lib/events.ts`). Skrip evaluasi & dataset ada di `lib/eval/` + `scripts/evaluasi-{chatbot,klasifikasi}.ts` (`npm run evaluasi:chatbot`, `npm run evaluasi:klasifikasi`; mendukung `--dry-run`; hasil live ditulis ke `docs/evaluasi/` bila `.env` tersedia). Backend live Supabase, DeepSeek nyata, hasil evaluasi live, dan korpus dokumen resmi belum diuji karena belum ada `.env` dan `data/documents/` masih placeholder.

---

## 3. Aturan wajib

### 3.1 Rahasia & environment
- API key DeepSeek, Supabase service role key, dan password demo **hanya di `.env`** (server), tidak boleh di-commit, tidak ditulis di kode/README/log/chat.
- `.env.example` hanya berisi nama variabel + placeholder kosong. `.env` masuk `.gitignore`.
- Password akun demo dibaca dari `.env` (`DEMO_ADMIN_PASSWORD`, `DEMO_SALES1_PASSWORD`, `DEMO_SALES2_PASSWORD`, `DEMO_PEMBELI_PASSWORD`) saat seed; gagal dengan pesan jelas jika kosong.
- Service role key hanya dipakai di server untuk operasi tertentu (mis. notifikasi untuk user lain, tulis `concerns`, klasifikasi). Client browser memakai anon key dan dibatasi RLS.
- Jangan pernah menampilkan nilai rahasia di output, log, commit, atau pesan error.

### 3.2 Data & keaslian
- **Jangan mengarang spesifikasi, harga, promo, atau syarat garansi.** Sumber hanya `vinfastauto.id` dan brosur resmi yang ditautkan di sana.
- Field yang tidak tersedia di sumber = `null` (bukan dikarang). Di UI tampilkan **"data belum tersedia"**; jangan menebak angka.
- Materi yang belum tersedia (mis. dealer yang belum terkonfirmasi, dokumen yang belum terkumpul) memakai **placeholder yang jelas berlabel** (mis. `dummy simulasi`, `TODO: belum tersedia`) dan dicatat di `SOURCES.md`/`docs/agent-log.md`.
- Harga & spesifikasi selalu menyertakan sumber + tanggal ambil; tampilkan "harga dapat berubah". Harga di `models.json` adalah OTR indikatif Jakarta "From/mulai", bukan harga final dealer.
- Data `data/` sudah diverifikasi user dan boleh diperbaiki menyusul; seed (Langkah 3) selalu membaca ulang versi terbaru dari `data/`. Jangan hardcode data model di kode aplikasi.
- Standar jarak tempuh = **NEDC** (`standar_jarak = 'NEDC'`). Jangan memakai WLTP.
- Jangan memakai PII asli; semua pengguna/dealer contoh adalah dummy.

### 3.3 AI (DeepSeek)
- Semua panggilan DeepSeek memakai model dari env `DEEPSEEK_MODEL` (default `deepseek-flash`). **Jangan memakai `deepseek-chat`.**
- Setiap panggilan wajib menyertakan `thinking: { type: "disabled" }` (eksplisit; default DeepSeek adalah thinking aktif).
- Temperature: chatbot 0.1–0.2, klasifikasi 0.0–0.1, penjelasan rekomendasi 0.2. `max_tokens`: chat 600, klasifikasi 300, penjelasan 800.
- Timeout: penjelasan rekomendasi 8 dtk; chatbot 20 dtk per jawaban; retry 1× untuk error jaringan.
- Klasifikasi memakai `response_format: { type: "json_object" }` + validasi Zod; gagal → retry 1× → fallback.
- Semua panggilan LLM di server (route handler / server action). Tidak ada API key di browser.
- `lib/ai/` menyediakan provider abstrak (`chat()` dan `chatJSON()`) agar mudah ditukar.
- Simpan `model_version` (mis. `deepseek-flash` / `fallback-rule-v1`) pada record hasil.

### 3.4 RAG (leksikal, tanpa embedding)
- Chunking per heading, maks ±500 kata, overlap 60 kata, baris tabel tetap dalam satu chunk.
- Query = kata kunci pertanyaan **tanpa daftar stopword**, digabung **OR** (`kata1 | kata2 | ...`, konfigurasi `simple`).
- Ranking `ts_rank` + `pg_trgm` similarity, ambil top 5 chunk dari dokumen aktif; ambang relevansi dikalibrasi saat uji dan disimpan sebagai konstanta terdokumentasi.
- Wajib sitasi `[S1]`…`[S5]` untuk jawaban `terjawab` berbasis dokumen (`dasar: "dokumen"`); validasi sitasi dan validasi angka (Rp/persen/km) terhadap chunk yang disitasi; gagal → regenerate 1× → template `tidak_tahu`.
- Pertanyaan dalam cakupan VinFast/mobil listrik/EV yang tidak ada di dokumen boleh dijawab dengan pengetahuan umum (`dasar: "umum"`, tanpa sitasi, tanpa nominal rupiah, tanpa mengarang harga/promo/garansi resmi). LLM tetap dipanggil saat retrieval kosong agar bisa membedakan pertanyaan umum dalam topik vs di luar topik.
- Pertanyaan di luar topik → selalu `ditolak` dengan sopan. Jangan mengarang harga/promo/garansi.

### 3.5 Keamanan, role, dan consent
- **Selalu validasi role & input di server** (Zod + cek sesi/profil); jangan hanya mengandalkan UI.
- Role: `pembeli`, `sales`, `admin`. Pembeli tidak boleh mengakses `/admin` atau `/sales/*`; sales hanya dealer sendiri; sales tidak bisa menurunkan role admin terakhir.
- `bookings.consent_followup` **tanpa default DB**; server wajib mengisi dari checkbox (harus `true`).
- "Minta dihubungi sales" **wajib memilih dealer**; tanpa dealer → ditolak server.
- Prospek sales = pengguna ber-consent dengan booking **atau** `sales_requests` ke dealer sales tsb (bukan dari `profiles.dealer_id`). Tanpa consent → tidak tampil di prospek/`concerns`; chat tanpa consent tidak boleh diringkas untuk klasifikasi.
- Transisi status booking yang tidak sah ditolak di server; setiap perubahan dicatat di `booking_status_history` dan membuat notifikasi.
- `tingkat_minat` dihitung aturan kode: `tinggi` = booking `diajukan`/`dikonfirmasi`/`selesai`; `sedang` = tidak tinggi & punya `sales_requests`; `rendah` = lainnya. Dihitung ulang tiap status booking berubah dan saat `sales_requests` dibuat; rekomendasi & chat tidak memengaruhinya.
- RLS aktif di semua tabel; rate limit chat sederhana (mis. 20 pesan/jam/pengguna).

### 3.6 Alur kerja & kualitas
- **Satu fitur per langkah**; jelaskan kode yang dibuat dan file yang diubah. Jangan mengerjakan langkah berikutnya sebelum langkah saat ini selesai dan diuji.
- **Langkah 6 hanya stub kosong `klasifikasiProspek()`** (mengembalikan `null`); implementasi klasifikasi LLM + aturan minat seluruhnya di Langkah 8.
- **Jangan membuat tabel `battery_sims`** sebelum Langkah 13 (P3, migrasi terpisah).
- Jalankan build/lint/test sebelum menyatakan langkah selesai; **laporkan error apa adanya**, jangan disembunyikan.
- Jangan melakukan seed sebelum data diverifikasi (sudah diverifikasi user; seed dikerjakan di Langkah 3).
- Perbarui `docs/agent-log.md` tiap langkah: prompt, ringkasan hasil, bug, perbaikan, commit hash.
- Source of truth `PRD.md`; jika menyimpang, perbarui PRD lebih dulu.
- Bahasa UI Indonesia; footer disclaimer merek dan AI disclaimer sesuai PRD bagian 8.

---

## 4. Konvensi commit & log

- Branch utama: `main`.
- Format pesan commit: **`feat(step-N): ringkasan singkat`** (contoh: `feat(step-1): scaffold Next.js + migrasi skema P1+P2`). Perbaikan di langkah yang sama: `fix(step-N): ...`; dokumentasi: `docs(step-N): ...`.
- Satu langkah = satu prompt → uji → perbaiki → commit → catat di `docs/agent-log.md`.
- Jangan commit `.env`, kunci, password, atau data pribadi. Jangan commit `node_modules/`, `.next/`, atau artefak build.
- `docs/agent-log.md` memakai tabel: `| Langkah | Prompt | Hasil | Bug | Perbaikan | Commit |`.

## 5. Perintah (akan tersedia setelah Langkah 1)

```bash
npm run dev             # jalankan lokal
npm run build           # build produksi
npm run lint            # lint
npm run typecheck       # cek TypeScript
npm test                # unit test (Vitest)
npm run check:supabase  # uji koneksi + cek tabel (butuh .env)
npm run seed            # seed models, dealer dummy, akun demo, prospek contoh (butuh .env)
npm run reindex         # chunk + indeks dokumen RAG (menyusul Langkah 6)
```

Jangan menjalankan perintah yang belum tersedia dan mengklaim berhasil. Seed membutuhkan `.env` berisi URL/anon/service role Supabase dan `DEMO_*_PASSWORD`; tanpa itu seed gagal dengan pesan jelas.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
