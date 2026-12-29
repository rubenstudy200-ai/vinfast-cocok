# Agent Log — VinFast Cocok

Catatan tiap langkah sesuai PRD bagian 13: satu langkah = satu prompt → uji → perbaiki → commit → catat di sini.

| Langkah | Prompt | Hasil | Bug | Perbaikan | Commit |
|---|---|---|---|---|---|
| 2 — Data ke `data/` | Kumpulkan data 9 model + sumber resmi ke `data/`, tanpa seed; tampilkan ringkasan untuk verifikasi | `data/models.json` (9 baris), `data/SOURCES.md` (14 sumber), migrasi `car_models`, PRD diperbarui (9 model, kolom baru, tanpa WLTP). Semua `gambar_url` dicek HTTP 200. User memverifikasi data dan mengizinkan perbaikan menyusul. | Data awal VF 5 sempat mencantumkan waktu charging brosur yang keliru; beberapa field tidak tersedia di sumber resmi | Catatan charging VF 5 dikoreksi; field tak tersedia diisi `null` + dicatat di `SOURCES.md`; konflik antar sumber (VF 5 range, VF 6 AC, VF 7 Plus range) ditandai | _(sebelum repo Git diinisialisasi)_ |
| 0 — Inisialisasi repo & dokumen | Baca PRD.md; buat AGENTS.md berisi stack, struktur folder, aturan; jangan menulis kode dulu | Repo Git diinisialisasi (branch `main`), `.gitignore`, `.env.example` (placeholder), `AGENTS.md`, `docs/agent-log.md`; `PRD.md`, `data/`, migrasi `car_models` ikut di-commit awal. Tidak ada kode aplikasi. | — | — | commit awal Step 0 |
