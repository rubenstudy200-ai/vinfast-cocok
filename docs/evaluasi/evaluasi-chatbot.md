# Evaluasi Chatbot RAG — 30 Pertanyaan

- Tanggal: 2026-12-29T18:14:35.849Z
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
| F-01 | faktual | Berapa jarak tempuh VinFast VF 5? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Jarak tempuh VinFast VF 5 adalah di bawah 260 km (standar NEDC) [S1]. Untuk VF 5 Eco, jarak tempuh NEDC tercatat 260 km [S4]. |
| F-02 | faktual | Berapa harga OTR VinFast VF 3? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Harga OTR Jakarta VF 3 mulai dari Rp230.130.000 dengan baterai, atau Rp156.000.000 tanpa baterai (skema langganan) [S3]. Harga ini bersifat indikatif, dapat berubah, dan berbeda di kota lain [S4]. |
| F-03 | faktual | Berapa kapasitas baterai VinFast VF 6 Eco? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Kapasitas baterai VinFast VF 6 Eco adalah 59,6 kWh [S1]. Varian VF 6 Plus juga memakai baterai 59,6 kWh [S1]. |
| F-04 | faktual | Berapa jumlah kursi VinFast VF MPV 7? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | VinFast VF MPV 7 berkapasitas 7 kursi [S1]. |
| F-05 | faktual | Berapa harga OTR VinFast VF 6 Plus? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Harga OTR indikatif Jakarta untuk VinFast VF 6 Plus adalah Rp461.600.000 dengan baterai, atau Rp413.700.000 tanpa baterai (skema langganan) [S2][S5]. Harga ini merupakan harga mulai dari dan dapat berubah serta berbeda … |
| F-06 | faktual | Berapa jarak tempuh VinFast VF e34? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Jarak tempuh VinFast VF e34 adalah 318 km (NEDC) [S1]. |
| F-07 | faktual | Berapa lama charging DC VinFast VF 3 dari 10% ke 70%? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Pengisian cepat DC VF 3 dari 10% ke 70% memerlukan sekitar 36 menit [S1][S3]. |
| F-08 | faktual | Apa standar pengukuran jarak tempuh yang digunakan VinFast di Indonesia? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Berdasarkan tabel perbandingan resmi, jarak tempuh model-model VinFast di Indonesia dicantumkan dengan standar pengukuran NEDC, misalnya VF 3 215 km, VF 5 Eco 260 km, VF 6 Eco 470 km, dan VF 7 Plus 471 km [S1]. Namun, d… |
| F-09 | faktual | Berapa harga OTR VinFast Limo Green? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Harga OTR Jakarta VinFast Limo Green mulai dari Rp389.000.000 dengan baterai, atau Rp319.000.000 tanpa baterai (skema langganan) [S3]. Harga ini bersifat indikatif, OTR Jakarta, dicatat 29 Desember 2026, dan dapat berub… |
| F-10 | faktual | Berapa kapasitas baterai VinFast VF 5 Eco? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Kapasitas baterai VinFast VF 5 Eco adalah 29,6 kWh [S4]. |
| F-11 | faktual | Berapa jarak tempuh VinFast VF 7 Plus? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Jarak tempuh VF 7 Plus tercatat 471 km (NEDC) pada tabel spesifikasi [S1][S4]. Namun perlu dicatat, bagian atas halaman VF 7 pernah menampilkan 496 km (NEDC), sehingga sebaiknya dikonfirmasikan ke sales [S2]. |
| F-12 | faktual | Berapa kapasitas baterai VinFast VF 7 Plus? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Kapasitas baterai VinFast VF 7 Plus adalah 70,8 kWh [S1]. |
| S-01 | sintesis | Bandingkan jarak tempuh dan kapasitas baterai VF 6 Eco dengan VF 7 Plus. | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | VF 6 Eco memiliki baterai 59,6 kWh dengan jarak tempuh 470 km (NEDC) [S1]. VF 7 Plus memiliki baterai 70,8 kWh dengan jarak tempuh 471 km (NEDC) [S2]. Jadi, VF 7 Plus berkapasitas baterai lebih besar (70,8 kWh vs 59,6 k… |
| S-02 | sintesis | Model VinFast mana yang memiliki jarak tempuh NEDC paling jauh, dan berapa angkanya? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Model dengan jarak tempuh NEDC paling jauh adalah VF 7 Plus, yaitu 471 km [S1]. Sebagai pembanding, VF 6 Eco 470 km dan Limo Green serta VF MPV 7 450 km [S1]. |
| S-03 | sintesis | Bandingkan harga Limo Green dan VF MPV 7: model mana yang lebih murah dan berapa harganya? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Limo Green lebih murah daripada VF MPV 7. Harga Limo Green mulai dari Rp389.000.000 dengan baterai (Rp319.000.000 tanpa baterai), sedangkan VF MPV 7 mulai dari Rp420.000.000 dengan baterai (Rp345.000.000 tanpa baterai) … |
| S-04 | sintesis | Sebutkan model VinFast yang memiliki 7 kursi menurut sumber resmi. | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Model VinFast yang memiliki 7 kursi menurut tabel perbandingan resmi adalah Limo Green dan VF MPV 7 [S2]. Keduanya juga tercatat dipasarkan di Indonesia [S3]. |
| S-05 | sintesis | Berapa waktu charging DC VF 3, VF 5, dan VF 6 menurut sumber resmi? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Menurut sumber resmi, pengisian cepat DC VF 3 dari 10% ke 70% sekitar 36 menit [S1][S5]. VF 5 Eco dari 10% ke 70% kurang dari 34 menit, dan halaman resmi juga menyebut 0% ke 70% sekitar 32 menit tergantung charger dan k… |
| S-06 | sintesis | Apakah semua model VinFast punya angka daya AC onboard di sumber resmi? Sebutkan model yang angkany… | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Tidak semua model mencantumkan angka daya AC onboard di sumber resmi. Yang tersedia: VF 6 Eco dan VF 6 Plus mendukung pengisian AC rumah sampai 11 kW, dengan brosur resmi menyebut onboard AC charger maksimum 7,2 kW [S2]… |
| S-07 | sintesis | Model mana saja yang jarak tempuh NEDC-nya 450 km atau lebih? | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | Model dengan jarak tempuh NEDC 450 km atau lebih adalah VF 6 Eco (470 km), VF 7 Plus (471 km), Limo Green (450 km), dan VF MPV 7 (450 km) [S1]. Limo Green juga tercatat 7 kursi, baterai 60,2 kWh, dan jarak tempuh 450 km… |
| S-08 | sintesis | Bandingkan VF 6 Eco dan VF 7 Eco dari sisi jarak tempuh dan baterai, lalu sebutkan mana yang lebih … | terjawab | Benar | Jawaban sesuai fakta kunci dan memiliki sitasi valid. | VF 6 Eco memakai baterai 59,6 kWh dengan jarak tempuh NEDC 470 km [S1]. VF 7 Eco juga memakai baterai 59,6 kWh dengan jarak tempuh NEDC 430 km [S2]. Jadi, dari sisi jarak tempuh, VF 6 Eco lebih jauh (470 km vs 430 km), … |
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
