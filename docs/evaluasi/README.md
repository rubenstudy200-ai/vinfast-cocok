# Evaluasi Fitur AI

Folder ini menyimpan hasil mentah JSON dan ringkasan Markdown evaluasi AI
(PRD bagian 9.2). **Belum ada hasil live yang di-commit** karena proyek belum
memiliki `.env` (DeepSeek/Supabase) dan `data/documents/` masih placeholder.

## Skrip yang tersedia

| Skrip | Perintah | Prasyarat |
|---|---|---|
| Evaluasi chatbot RAG 30 pertanyaan (12 faktual, 8 sintesis, 10 luar dokumen) | `npm run evaluasi:chatbot` | `.env` lengkap (DeepSeek + Supabase service role) dan dokumen resmi aktif di tabel `documents` |
| Evaluasi klasifikasi prospek 30 contoh berlabel (6 per kategori utama) | `npm run evaluasi:klasifikasi` | `DEEPSEEK_API_KEY` di `.env` |

Keduanya mendukung mode validasi dataset tanpa layanan:

```bash
npm run evaluasi:chatbot -- --dry-run
npm run evaluasi:klasifikasi -- --dry-run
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

Skrip keluar dengan kode 1 bila ambang lulus tidak terpenuhi (berguna untuk
mencatat kegagalan apa adanya di `docs/agent-log.md`).

## Dataset

- `lib/eval/chatbot-questions.ts` — 30 pertanyaan; fakta kunci diambil dari
  `data/models.json` / `data/SOURCES.md` yang sudah diverifikasi.
- `lib/eval/klasifikasi-contoh.ts` — 30 contoh berlabel manual seimbang
  (6 per kategori utama, beberapa multi-label) dengan konteks aktivitas
  (`chat_messages`, `rekomendasi_terakhir`, `bookings`, `sales_requests`).

## Belum dikerjakan (Langkah 10 lainnya)

- Skrip evaluasi retrieval (`evaluasi-retrieval`, Hit@5 ≥ 80%).
- Skrip evaluasi 10 skenario penjelasan rekomendasi.
- Unit test 12 skenario `tingkat_minat` sudah ada di `tests/klasifikasi-prospek.test.ts`.
