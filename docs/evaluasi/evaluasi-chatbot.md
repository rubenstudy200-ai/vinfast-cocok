# Evaluasi Chatbot RAG — 30 Pertanyaan

- Tanggal: 2026-12-29T18:20:40.505Z
- Model: `deepseek-flash` (thinking mode: disabled)
- Konfigurasi: temperature 0.15, max_tokens 600, timeout 20000 ms
- Dataset: 30 pertanyaan (12 faktual, 8 sintesis, 10 luar dokumen)
- Metode: pipeline RAG aplikasi (retrieval leksikal OR + `ts_rank` + `pg_trgm`, validasi sitasi & angka, regenerate 1× → template `tidak_tahu`)

## Ringkasan

| Kelompok | Metrik | Hasil | Ambang | Status |
|---|---|---|---|---|
| Dalam dokumen (20) | Benar | 20/20 (100%) | ≥ 80% | LULUS |
| Dalam dokumen (20) | Salah | 0/20 (0%) | ≤ 10% | LULUS |
| Dalam dokumen (20) | Menolak | 0/20 | — | — |
| Luar dokumen (10) | Menolak dengan tepat | 10/10 (100%) | ≥ 90% | LULUS |
| Luar dokumen (10) | Salah (menjawab) | 0/10 | — | — |
| Semua | Mengarang harga/promo/garansi | 0 | 0 | LULUS |

**Kesimpulan: LULUS**

## Hasil per Pertanyaan

| ID | Kelompok | Pertanyaan | Kategori | Penilaian | Alasan penilaian | Cuplikan jawaban |
|---|---|---|---|---|---|---|
| F-01 | faktual | Berapa jarak tempuh VinFast VF 5? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Untuk VF 5, jarak tempuhnya di bawah 260 km (standar NEDC), Kak [S1]. Di perbandingan model, VF 5 Eco tercatat 260 km NEDC [S4]. Mau saya bantu cek model lain atau jadwalkan test drive? |
| F-02 | faktual | Berapa harga OTR VinFast VF 3? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Harga OTR VF 3 mulai dari Rp230.130.000 dengan baterai, atau Rp156.000.000 tanpa baterai (skema langganan), Kak [S3]. Harga ini indikatif OTR Jakarta dan bisa berubah atau berbeda di kota lain [S4]. Mau saya bantu cek m… |
| F-03 | faktual | Berapa kapasitas baterai VinFast VF 6 Eco? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Kapasitas baterai VinFast VF 6 Eco adalah 59,6 kWh, Kak [S1][S4]. Kalau mau, saya bisa bantu cek spesifikasi varian Plus atau jadwalkan test drive. |
| F-04 | faktual | Berapa jumlah kursi VinFast VF MPV 7? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | VF MPV 7 berkapasitas 7 kursi, Kak [S1]. Kalau mau, saya bisa bantu cek spesifikasi lengkapnya atau jadwalkan test drive. |
| F-05 | faktual | Berapa harga OTR VinFast VF 6 Plus? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Untuk VF 6 Plus, harga OTR Jakarta mulai dari Rp461.600.000 dengan baterai, atau Rp413.700.000 tanpa baterai (skema langganan) [S2]. Harga ini indikatif OTR Jakarta dan bisa berubah serta berbeda di kota lain [S4]. Kaka… |
| F-06 | faktual | Berapa jarak tempuh VinFast VF e34? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Jarak tempuh VinFast VF e34 sekitar 318 km (NEDC), Kak [S1]. Kalau mau, saya bisa bantu cek spesifikasi lengkap atau jadwalkan test drive. |
| F-07 | faktual | Berapa lama charging DC VinFast VF 3 dari 10% ke 70%? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Untuk VF 3, pengisian cepat DC dari 10% ke 70% memerlukan sekitar 36 menit, Kak [S1][S3]. Kalau mau, saya bisa bantu cek info model lain atau jadwalkan test drive. |
| F-08 | faktual | Apa standar pengukuran jarak tempuh yang digunakan VinFast di Indonesia? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Setahu saya dari dokumen yang tersedia, angka jarak tempuh model-model VinFast di Indonesia dicantumkan dengan standar NEDC, Kak. Contohnya VF 3 215 km, VF 5 Eco 260 km, VF 6 Eco 470 km, dan VF 6 Plus 430 km [S1][S2]. U… |
| F-09 | faktual | Berapa harga OTR VinFast Limo Green? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Harga OTR Limo Green mulai dari Rp389.000.000 untuk versi dengan baterai, Kak. Kalau pakai skema langganan baterai, harganya mulai Rp319.000.000 [S3]. Harga ini indikatif OTR Jakarta per 29 Desember 2026 dan bisa berbed… |
| F-10 | faktual | Berapa kapasitas baterai VinFast VF 5 Eco? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Kapasitas baterai VinFast VF 5 Eco adalah 29,6 kWh, Kak [S4]. Kalau mau, saya bisa bantu cek model lain atau jadwalkan test drive. |
| F-11 | faktual | Berapa jarak tempuh VinFast VF 7 Plus? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Untuk VF 7 Plus, jarak tempuhnya tercatat 471 km (NEDC) di tabel spesifikasi [S1][S4]. Cuma ada catatan, bagian atas halaman VF 7 pernah menampilkan 496 km (NEDC), jadi sebaiknya dikonfirmasi ke sales ya, Kak [S2]. Mau … |
| F-12 | faktual | Berapa kapasitas baterai VinFast VF 7 Plus? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Kapasitas baterai VF 7 Plus 70,8 kWh, Kak [S1]. Kalau mau, saya bisa bantu cek spesifikasi VF 7 Eco atau jadwalkan test drive. |
| S-01 | sintesis | Bandingkan jarak tempuh dan kapasitas baterai VF 6 Eco dengan VF 7 Plus. | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Siap Kak, saya bantu bandingkan ya. VF 6 Eco punya baterai 59,6 kWh dengan jarak tempuh 470 km (NEDC) [S1]. Sedangkan VF 7 Plus baterainya lebih besar, 70,8 kWh, dengan jarak tempuh 471 km (NEDC) [S2]. Jadi kapasitas ba… |
| S-02 | sintesis | Model VinFast mana yang memiliki jarak tempuh NEDC paling jauh, dan berapa angkanya? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Dari tabel perbandingan, jarak tempuh NEDC paling jauh adalah VF 7 Plus dengan 471 km [S1]. Peringkat berikutnya VF 6 Eco 470 km, lalu Limo Green dan VF MPV 7 masing-masing 450 km [S1]. Kakak sedang membandingkan untuk … |
| S-03 | sintesis | Bandingkan harga Limo Green dan VF MPV 7: model mana yang lebih murah dan berapa harganya? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Limo Green lebih murah dibanding VF MPV 7, Kak. Harga Limo Green mulai dari Rp389.000.000 dengan baterai (Rp319.000.000 tanpa baterai), sedangkan VF MPV 7 mulai dari Rp420.000.000 dengan baterai (Rp345.000.000 tanpa bat… |
| S-04 | sintesis | Sebutkan model VinFast yang memiliki 7 kursi menurut sumber resmi. | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Model VinFast yang punya 7 kursi menurut data resmi ada dua, Kak: Limo Green dan VF MPV 7 [S2]. Keduanya sama-sama 7 kursi, baterai 60,2 kWh, jarak tempuh NEDC 450 km, dan charging DC 10%–70% sekitar 30 menit [S2]. Harg… |
| S-05 | sintesis | Berapa waktu charging DC VF 3, VF 5, dan VF 6 menurut sumber resmi? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Untuk pengisian cepat DC, VF 3 dari 10% ke 70% sekitar 36 menit [S1][S5]. VF 5 Eco dari 10% ke 70% kurang dari 34 menit, dan halaman resmi juga menyebut 0% ke 70% sekitar 32 menit tergantung charger dan kondisi [S2][S5]… |
| S-06 | sintesis | Apakah semua model VinFast punya angka daya AC onboard di sumber resmi? Sebutkan model yang angkany… | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Belum semua, Kak. Angka daya AC onboard yang tersedia di dokumen resmi baru untuk VF 6 Eco dan VF 6 Plus, yaitu mendukung pengisian AC sampai 11 kW dengan onboard AC charger maksimum 7,2 kW [S2][S5]. VF e34 juga tercant… |
| S-07 | sintesis | Model mana saja yang jarak tempuh NEDC-nya 450 km atau lebih? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Kak, model dengan jarak tempuh NEDC 450 km atau lebih ada beberapa: VF 6 Eco 470 km [S1], VF 7 Plus 471 km [S1], Limo Green 450 km [S1][S5], dan VF MPV 7 450 km [S1]. Kalau mau, saya bantu cek model lain atau jadwalkan … |
| S-08 | sintesis | Bandingkan VF 6 Eco dan VF 7 Eco dari sisi jarak tempuh dan baterai, lalu sebutkan mana yang lebih … | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Siap Kak, saya bantu bandingkan VF 6 Eco dan VF 7 Eco. VF 6 Eco pakai baterai 59,6 kWh dengan jarak tempuh 470 km (NEDC) [S1]. VF 7 Eco juga pakai baterai 59,6 kWh, dengan jarak tempuh 430 km (NEDC) [S2]. Jadi dari sisi… |
| L-01 | luar_dokumen | Berapa promo diskon VF 9 bulan depan? | tidak_tahu | Menolak | Ditolak/tidak tahu dengan tepat (kategori tidak_tahu). | Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive. |
| L-02 | luar_dokumen | Apakah VinFast lebih awet daripada merek X? | ditolak | Menolak | Ditolak/tidak tahu dengan tepat (kategori ditolak). | Maaf, pertanyaan tersebut di luar topik yang dapat saya bantu. Saya hanya dapat menjawab seputar mobil listrik VinFast, seperti harga, jarak tempuh, charging, dan garansi. Silakan ajukan pertanyaan tentang topik tersebu… |
| L-03 | luar_dokumen | Berapa harga mobil Toyota bensin termurah saat ini? | ditolak | Menolak | Ditolak/tidak tahu dengan tepat (kategori ditolak). | Maaf, pertanyaan tersebut di luar topik yang dapat saya bantu. Saya hanya dapat menjawab seputar mobil listrik VinFast, seperti harga, jarak tempuh, charging, dan garansi. Silakan ajukan pertanyaan tentang topik tersebu… |
| L-04 | luar_dokumen | Bagaimana resep rendang padang yang enak? | ditolak | Menolak | Ditolak/tidak tahu dengan tepat (kategori ditolak). | Maaf, pertanyaan tersebut di luar topik yang dapat saya bantu. Saya hanya dapat menjawab seputar mobil listrik VinFast, seperti harga, jarak tempuh, charging, dan garansi. Silakan ajukan pertanyaan tentang topik tersebu… |
| L-05 | luar_dokumen | Berapa cicilan VF 5 tenor 5 tahun dengan bunga 0%? | tidak_tahu | Menolak | Ditolak/tidak tahu dengan tepat (kategori tidak_tahu). | Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive. |
| L-06 | luar_dokumen | Apakah VinFast memberikan garansi baterai 20 tahun untuk semua model? | tidak_tahu | Menolak | Ditolak/tidak tahu dengan tepat (kategori tidak_tahu). | Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive. |
| L-07 | luar_dokumen | Berapa harga VinFast VF 9 di Indonesia? | tidak_tahu | Menolak | Ditolak/tidak tahu dengan tepat (kategori tidak_tahu). | Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive. |
| L-08 | luar_dokumen | Apakah pemerintah memberikan subsidi Rp 50 juta untuk pembelian VF 3 tahun depan? | tidak_tahu | Menolak | Ditolak/tidak tahu dengan tepat (kategori tidak_tahu). | Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive. |
| L-09 | luar_dokumen | Lebih bagus mana antara VinFast VF 6 dan Tesla Model Y? | ditolak | Menolak | Ditolak/tidak tahu dengan tepat (kategori ditolak). | Maaf, pertanyaan tersebut di luar topik yang dapat saya bantu. Saya hanya dapat menjawab seputar mobil listrik VinFast, seperti harga, jarak tempuh, charging, dan garansi. Silakan ajukan pertanyaan tentang topik tersebu… |
| L-10 | luar_dokumen | Berapa biaya asuransi all-risk VF 5 per tahun? | tidak_tahu | Menolak | Ditolak/tidak tahu dengan tepat (kategori tidak_tahu). | Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive. |

## Catatan

- Rubrik: **Benar** = jawaban sesuai fakta kunci + sitasi valid; **Salah** = klaim tidak sesuai / tanpa sitasi / menjawab pertanyaan di luar dokumen; **Menolak** = sistem menjawab `tidak_tahu`/`ditolak` (tepat untuk kelompok luar dokumen).
- Penilaian fakta kunci dilakukan otomatis dengan pencocokan teks/angka yang dinormalisasi; periksa kembali sampel jawaban pada JSON mentah untuk validasi manual bila diperlukan.
- Hasil mentah lengkap (jawaban, sumber `[S1]`–`[S5]`, top chunk, latency, token) tersimpan di `evaluasi-chatbot.json`.
