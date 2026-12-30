# Evaluasi Fitur AI

Folder ini menyimpan hasil mentah JSON dan ringkasan Markdown evaluasi AI
(PRD bagian 9.2).

## Hasil live yang tersedia

| Evaluasi | Tanggal | Hasil | File |
|---|---|---|---|
| Chatbot RAG 30 pertanyaan (12 faktual, 8 sintesis, 10 luar dokumen) | 29 Desember 2026 | **LULUS** — dalam dokumen 20/20 Benar (100%), 0 Salah; luar dokumen 10/10 menolak tepat (100%); 0 karangan harga/promo/garansi | `evaluasi-chatbot.json`, `evaluasi-chatbot.md` |
| Klasifikasi prospek 30 contoh berlabel | 30 Desember 2026 | **LULUS** — akurasi kategori utama 96.7% (29/30), macro-F1 0.966, exact match himpunan kategori 70.0% (21/30), fallback LLM 0/30 | `evaluasi-klasifikasi.json`, `evaluasi-klasifikasi.md` |
| Penjelasan rekomendasi 10 skenario | 30 Desember 2026 | **LULUS** — 10/10 skenario lulus (100%), 0 pelanggaran fakta | `evaluasi-penjelasan.json`, `evaluasi-penjelasan.md` |

Semua evaluasi live dijalankan memakai DeepSeek `deepseek-flash` (thinking
disabled) dan pipeline aplikasi. Evaluasi chatbot live dijalankan sebelum
perubahan aturan jawaban pengetahuan umum (`c560416`), sehingga hasil terbarunya
perlu dijalankan ulang.

## Skrip yang tersedia

| Skrip | Perintah | Prasyarat |
|---|---|---|
| Evaluasi chatbot RAG 30 pertanyaan (12 faktual, 8 sintesis, 10 luar dokumen) | `npm run evaluasi:chatbot` | `.env` lengkap (DeepSeek + Supabase service role) dan dokumen resmi aktif di tabel `documents` |
| Evaluasi klasifikasi prospek 30 contoh berlabel (6 per kategori utama) | `npm run evaluasi:klasifikasi` | `DEEPSEEK_API_KEY` di `.env` |
| Evaluasi penjelasan rekomendasi 10 skenario profil ekstrem | `npm run evaluasi:penjelasan` | `.env` lengkap (DeepSeek + Supabase service role) |

Keduanya mendukung mode validasi dataset tanpa layanan:

```bash
npm run evaluasi:chatbot -- --dry-run
npm run evaluasi:klasifikasi -- --dry-run
npm run evaluasi:penjelasan -- --dry-run
```

Opsi `--out <folder>` mengganti folder keluaran (default `docs/evaluasi`).

## Keluaran saat dijalankan live

- `docs/evaluasi/evaluasi-chatbot.json` dan `docs/evaluasi/evaluasi-chatbot.md`:
  - per pertanyaan: kategori jawaban, jawaban, sitasi `[S1]`–`[S5]`, top chunk,
    latency, token, penilaian rubrik (`Benar`/`Salah`/`Menolak`), status karangan
    harga/promo/garansi;
  - ringkasan terhadap ambang PRD: dalam dokumen ≥ 80% Benar, ≤ 10% Salah;
    luar dokumen ≥ 90% menolak tepat; 0 karangan harga/promo/garansi.
- `docs/evaluasi/evaluasi-klasifikasi.json` dan
  `docs/evaluasi/evaluasi-klasifikasi.md`:
  - akurasi `kategori_utama`, macro-F1, exact match himpunan kategori,
    confusion matrix, metrik per kategori, dan daftar 30 prediksi;
  - ambang lulus: akurasi ≥ 80%, macro-F1 ≥ 0,75.
- `docs/evaluasi/evaluasi-penjelasan.json` dan
  `docs/evaluasi/evaluasi-penjelasan.md`:
  - per skenario: model teratas + skor, sumber alasan (`llm`/`template`),
    alasan tiap model, pengecekan angka terhadap data, faktor pembeda, bahasa;
  - ambang lulus: ≥ 9/10 skenario lulus dan 0 pelanggaran fakta.

Skrip keluar dengan kode 1 bila ambang lulus tidak terpenuhi (berguna untuk
mencatat kegagalan apa adanya di `docs/agent-log.md`).

## Dataset

- `lib/eval/chatbot-questions.ts` — 30 pertanyaan; fakta kunci diambil dari
  `data/models.json` / `data/SOURCES.md` yang sudah diverifikasi.
- `lib/eval/klasifikasi-contoh.ts` — 30 contoh berlabel manual seimbang
  (6 per kategori utama, beberapa multi-label) dengan konteks aktivitas
  (`chat_messages`, `rekomendasi_terakhir`, `bookings`, `sales_requests`).

## Belum dikerjakan (Langkah 10 lainnya)

- Menjalankan ulang evaluasi chatbot live setelah perubahan aturan jawaban
  pengetahuan umum (commit `c560416`) dan menyimpan hasil terbarunya.
- Skrip evaluasi retrieval (`evaluasi-retrieval`, Hit@5 ≥ 80%).
- Unit test 12 skenario `tingkat_minat` sudah ada di `tests/klasifikasi-prospek.test.ts`.
