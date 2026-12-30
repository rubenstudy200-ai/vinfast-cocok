# Evaluasi Penjelasan Rekomendasi - 10 Skenario

- Tanggal: 2026-12-30T08:53:59.251Z
- Model: `deepseek-flash` (thinking mode: disabled)
- Konfigurasi: temperature 0.2, max_tokens 800, timeout 8000 ms
- Metode: skor aturan `recommendModels` lalu penjelasan LLM (`explainRecommendations`), validasi angka terhadap data & faktor pembeda

## Ringkasan

| Metrik | Hasil | Ambang | Status |
|---|---|---|---|
| Skenario lulus | 10/10 (100%) | ≥ 90% (≥ 9/10) | LULUS |
| Pelanggaran fakta (angka/klaim bertentangan) | 0 | 0 | LULUS |

**Kesimpulan: LULUS**

## Hasil per Skenario

| ID | Skenario | Status | Model Teratas | Sumber | Faktor | Bahasa | Pelanggaran Fakta | Lulus |
|---|---|---|---|---|---|---|---|---|
| R-01 | Budget ketat | ok | #1 VinFast VF 3 (97) | llm | Ya | Ya | - | LULUS |
| R-02 | Penumpang 7 | ok | #1 VinFast Limo Green (97); #2 VinFast VF MPV 7 (97); #3 VinFast VF 3 (75) | llm | Ya | Ya | - | LULUS |
| R-03 | Daya rumah 900 VA | ok | #1 VinFast VF 3 (94); #2 VinFast VF 5 Eco (89.5); #3 VinFast Limo Green (89.5) | llm | Ya | Ya | - | LULUS |
| R-04 | Jarak 150 km per hari | ok | #1 VinFast Limo Green (89.5); #2 VinFast VF 6 Eco (89.5); #3 VinFast VF MPV 7 (89.5) | llm | Ya | Ya | - | LULUS |
| R-05 | Budget di atas semua harga | ok | #1 VinFast VF 5 Eco (97); #2 VinFast Limo Green (97); #3 VinFast VF 6 Eco (97) | llm | Ya | Ya | - | LULUS |
| R-06 | Budget menengah, penumpang 4 | ok | #1 VinFast VF 3 (100) | llm | Ya | Ya | - | LULUS |
| R-07 | Penumpang 7, jarak 100 km | ok | #1 VinFast Limo Green (97); #2 VinFast VF MPV 7 (97); #3 VinFast VF 6 Eco (72) | llm | Ya | Ya | - | LULUS |
| R-08 | Budget di bawah semua model | tidak_ada_model | - | template | Ya | Ya | - | LULUS |
| R-09 | Daya besar, jarak 150 km, penumpang 7 | ok | #1 VinFast Limo Green (97); #2 VinFast VF MPV 7 (97); #3 VinFast VF 6 Eco (72) | llm | Ya | Ya | - | LULUS |
| R-10 | Budget 450 juta, penumpang 5, daya 1300 VA | ok | #1 VinFast VF 5 Eco (94); #2 VinFast Limo Green (94); #3 VinFast VF 6 Eco (94) | llm | Ya | Ya | - | LULUS |

## Detail Alasan per Skenario

### R-01 — Budget ketat

Profil: budget Rp 250.000.000, jarak 30 km/hari, 2 penumpang, daya 900 VA.

- **#1 VinFast VF 3** (skor 97):
  - Harga OTR Rp230.130.000 masih di bawah budget Rp250.000.000.
  - Jarak tempuh 215 km NEDC jauh melebihi kebutuhan harian 30 km.
  - Kapasitas 4 kursi cukup untuk 2 penumpang; daya rumah 900 VA masih memadai dengan estimasi isi 3,6 jam.

### R-02 — Penumpang 7

Profil: budget Rp 500.000.000, jarak 40 km/hari, 7 penumpang, daya 2200 VA.

- **#1 VinFast Limo Green** (skor 97):
  - Harga OTR 389 juta, masih di bawah budget 500 juta.
  - Jarak tempuh 450 km NEDC, cukup untuk 40 km harian.
  - Kursi 7 penumpang sesuai kebutuhan; daya rumah 2200 VA masih terbatas (skor daya 80).
- **#2 VinFast VF MPV 7** (skor 97):
  - Harga OTR 420 juta, masih di bawah budget 500 juta.
  - Jarak tempuh 450 km NEDC, cukup untuk 40 km harian.
  - Kursi 7 penumpang sesuai kebutuhan; daya rumah 2200 VA masih terbatas (skor daya 80).
- **#3 VinFast VF 3** (skor 75):
  - Harga OTR 230,13 juta, paling hemat di bawah budget.
  - Jarak tempuh 215 km NEDC, cukup untuk 40 km harian.
  - Kekurangan: kapasitas tidak cukup karena hanya 4 kursi, sedangkan profil butuh 7 penumpang.

### R-03 — Daya rumah 900 VA

Profil: budget Rp 400.000.000, jarak 60 km/hari, 4 penumpang, daya 900 VA.

- **#1 VinFast VF 3** (skor 94):
  - Harga paling terjangkau, jauh di bawah budget.
  - Jarak 215 km cukup untuk 60 km harian.
  - Daya rumah 900 VA hanya memberi 0,72 kW, estimasi isi 7,21 jam.
- **#2 VinFast VF 5 Eco** (skor 89.5):
  - Harga masih di bawah budget dan kursi 5 penumpang.
  - Jarak 260 km aman untuk kebutuhan harian 60 km.
  - Daya rumah 900 VA terbatas, estimasi isi 9,49 jam.
- **#3 VinFast Limo Green** (skor 89.5):
  - Masih dalam budget, kursi 7 dan jarak 450 km.
  - Jarak jauh mengurangi kekhawatiran pengisian harian.
  - Daya rumah 900 VA hanya 0,72 kW, estimasi isi 11,15 jam.

### R-04 — Jarak 150 km per hari

Profil: budget Rp 500.000.000, jarak 150 km/hari, 4 penumpang, daya 2200 VA.

- **#1 VinFast Limo Green** (skor 89.5):
  - Harga OTR Rp389 juta, masih di bawah budget Rp500 juta.
  - Jarak tempuh 450 km NEDC, cukup untuk jarak harian 150 km.
  - Tujuh kursi, melebihi kebutuhan 4 penumpang; daya rumah 2200 VA hanya 1,76 kW sehingga estimasi isi 11,4 jam.
- **#2 VinFast VF 6 Eco** (skor 89.5):
  - Harga OTR Rp404,2 juta, masih di bawah budget Rp500 juta.
  - Jarak tempuh 470 km NEDC, cukup untuk jarak harian 150 km.
  - Lima kursi sesuai kebutuhan 4 penumpang; daya rumah 2200 VA hanya 1,76 kW sehingga estimasi isi 10,81 jam.
- **#3 VinFast VF MPV 7** (skor 89.5):
  - Harga OTR Rp420 juta, masih di bawah budget Rp500 juta.
  - Jarak tempuh 450 km NEDC, cukup untuk jarak harian 150 km.
  - Tujuh kursi, melebihi kebutuhan 4 penumpang; daya rumah 2200 VA hanya 1,76 kW sehingga estimasi isi 11,4 jam.

### R-05 — Budget di atas semua harga

Profil: budget Rp 1.000.000.000, jarak 80 km/hari, 5 penumpang, daya 3500 VA.

- **#1 VinFast VF 5 Eco** (skor 97):
  - Harga paling terjangkau di antara ketiga model.
  - Jarak tempuh 260 km cukup untuk 80 km harian.
  - Daya rumah 3500 VA masih memadai untuk pengisian.
- **#2 VinFast Limo Green** (skor 97):
  - Kapasitas 7 kursi melebihi kebutuhan 5 penumpang.
  - Jarak tempuh 450 km sangat lega untuk pemakaian harian.
  - Harga masih di bawah anggaran Rp1 miliar.
- **#3 VinFast VF 6 Eco** (skor 97):
  - Jarak tempuh 470 km paling jauh di antara ketiga model.
  - Kapasitas 5 kursi pas untuk kebutuhan penumpang.
  - Harga masih dalam anggaran Rp1 miliar.

### R-06 — Budget menengah, penumpang 4

Profil: budget Rp 300.000.000, jarak 20 km/hari, 4 penumpang, daya 1300 VA.

- **#1 VinFast VF 3** (skor 100):
  VinFast VF 3 cocok untuk kebutuhan harian Anda dengan jarak tempuh 215 km dan kapasitas 4 kursi. Harganya Rp230.130.000, masih di bawah anggaran Rp300.000.000. Dengan daya rumah 1300 VA, pengisian diperkirakan hanya 1,66 jam dan tidak perlu mengisi lebih dari sekali sehari.

### R-07 — Penumpang 7, jarak 100 km

Profil: budget Rp 600.000.000, jarak 100 km/hari, 7 penumpang, daya 4400 VA.

- **#1 VinFast Limo Green** (skor 97):
  - Harga OTR 389 juta, masih di bawah budget 600 juta.
  - Jarak tempuh 450 km NEDC, cukup untuk 100 km harian.
  - Kursi 7 sesuai kebutuhan penumpang; daya rumah 4400 VA masih memadai.
- **#2 VinFast VF MPV 7** (skor 97):
  - Harga OTR 420 juta, masih di bawah budget 600 juta.
  - Jarak tempuh 450 km NEDC, cukup untuk 100 km harian.
  - Kursi 7 sesuai kebutuhan penumpang; daya rumah 4400 VA masih memadai.
- **#3 VinFast VF 6 Eco** (skor 72):
  - Harga OTR 404,2 juta dan jarak 470 km NEDC, sesuai budget dan jarak harian.
  - Kekurangan: hanya 5 kursi, kapasitas tidak cukup untuk 7 penumpang.
  - Daya rumah 4400 VA masih memadai dengan estimasi isi 3,6 jam.

### R-08 — Budget di bawah semua model

Profil: budget Rp 100.000.000, jarak 30 km/hari, 2 penumpang, daya 1300 VA.

- Status: `tidak_ada_model` — Tidak ada model VinFast yang sesuai dengan budget Anda. Harga model termurah saat ini Rp 230.130.000. Anda dapat menaikkan budget atau berkonsultasi dengan sales.

### R-09 — Daya besar, jarak 150 km, penumpang 7

Profil: budget Rp 700.000.000, jarak 150 km/hari, 7 penumpang, daya 7700 VA.

- **#1 VinFast Limo Green** (skor 97):
  - Harga OTR 389 juta, masih di bawah budget 700 juta.
  - Jarak tempuh 450 km NEDC, cukup untuk jarak harian 150 km.
  - Kursi 7 penumpang sesuai kebutuhan, tanpa flags kekurangan.
- **#2 VinFast VF MPV 7** (skor 97):
  - Harga OTR 420 juta, masih di bawah budget 700 juta.
  - Jarak tempuh 450 km NEDC, cukup untuk jarak harian 150 km.
  - Kursi 7 penumpang sesuai kebutuhan, tanpa flags kekurangan.
- **#3 VinFast VF 6 Eco** (skor 72):
  - Harga OTR 404,2 juta, masih di bawah budget 700 juta.
  - Jarak tempuh 470 km NEDC, cukup untuk jarak harian 150 km.
  - Kekurangan: hanya 5 kursi, kapasitas tidak cukup untuk 7 penumpang.

### R-10 — Budget 450 juta, penumpang 5, daya 1300 VA

Profil: budget Rp 450.000.000, jarak 60 km/hari, 5 penumpang, daya 1300 VA.

- **#1 VinFast VF 5 Eco** (skor 94):
  - Harga paling hemat, jauh di bawah budget.
  - Jarak tempuh 260 km cukup untuk 60 km harian.
  - Daya rumah 1300 VA hanya memberi 1,04 kW, estimasi isi 6,57 jam.
- **#2 VinFast Limo Green** (skor 94):
  - Jarak tempuh 450 km, sangat lega untuk pemakaian harian.
  - Kursi 7, cocok untuk 5 penumpang dan lebih.
  - Daya rumah 1300 VA membatasi ke 1,04 kW, estimasi isi 7,72 jam.
- **#3 VinFast VF 6 Eco** (skor 94):
  - Jarak tempuh 470 km, paling jauh di antara pilihan.
  - Kursi 5 sesuai kebutuhan penumpang.
  - Daya rumah 1300 VA hanya 1,04 kW, estimasi isi 7,32 jam.
