# Evaluasi Klasifikasi Prospek — 30 Contoh

- Tanggal: 2026-12-30T08:52:40.543Z
- Model: `deepseek-flash` (thinking mode: disabled, JSON mode)
- Konfigurasi: temperature 0.05, max_tokens 300, timeout 10000 ms, retry 1× → fallback
- Dataset: 30 contoh berlabel manual, 10 contoh multi-label
- Distribusi label kategori utama: baterai 6, charging_jarak 6, purnajual_jual_kembali 6, harga 6, lainnya 6
- Fallback LLM gagal (status gagal): 0/30
- Catatan: LLM hanya dievaluasi pada kategori; tingkat minat dihitung aturan kode dan diuji unit test terpisah.

## Ringkasan Metrik

| Metrik | Hasil | Ambang lulus | Status |
|---|---|---|---|
| Akurasi kategori_utama | 96.7% (29/30) | ≥ 80% | LULUS |
| Macro-F1 kategori_utama | 0.966 | ≥ 0,75 | LULUS |
| Exact match himpunan kategori | 70.0% (21/30) | dilaporkan | — |

**Kesimpulan: LULUS**

## Metrik per Kategori Utama

| Kategori | Support | Precision | Recall | F1 |
|---|---|---|---|---|
| Baterai (`baterai`) | 6 | 1.000 | 1.000 | 1.000 |
| Charging & jarak tempuh (`charging_jarak`) | 6 | 1.000 | 1.000 | 1.000 |
| Purnajual & jual kembali (`purnajual_jual_kembali`) | 6 | 1.000 | 0.833 | 0.909 |
| Harga (`harga`) | 6 | 0.857 | 1.000 | 0.923 |
| Lainnya (`lainnya`) | 6 | 1.000 | 1.000 | 1.000 |

## Confusion Matrix (baris = label, kolom = prediksi)

| Aktual \ Prediksi | baterai | charging_jarak | purnajual_jual_kembali | harga | lainnya |
|---|---|---|---|---|---|
| baterai | 6 | 0 | 0 | 0 | 0 |
| charging_jarak | 0 | 6 | 0 | 0 | 0 |
| purnajual_jual_kembali | 0 | 0 | 5 | 1 | 0 |
| harga | 0 | 0 | 0 | 6 | 0 |
| lainnya | 0 | 0 | 0 | 0 | 6 |

## Hasil per Contoh

| ID | Skenario | Label utama | Prediksi utama | Label lain | Prediksi lain | Exact set | Status | Alasan prediksi |
|---|---|---|---|---|---|---|---|---|
| B-01 | Keamanan baterai saat panas + booking diajukan | baterai | baterai | — | — | Ya | terklasifikasi | Prospek menanyakan keamanan baterai saat sering terkena panas dan perlindungan garansi jika baterai rusak karena panas.… |
| B-02 | Garansi & penggantian baterai + permintaan sales | baterai | baterai | purnajual_jual_kembali | — | Tidak | terklasifikasi | Prospek menanyakan garansi baterai dan proses penggantian baterai beserta biayanya. Kedua pertanyaan tersebut termasuk … |
| B-03 | Umur pakai baterai + permintaan sales | baterai | baterai | — | — | Ya | terklasifikasi | Prospek menanyakan umur pakai baterai lithium dan keamanan baterai setelah 5 tahun pemakaian harian. Kedua pertanyaan t… |
| B-04 | Beli putus vs sewa baterai + rekomendasi + permintaan sales | baterai | baterai | harga | harga | Ya | terklasifikasi | Prospek menanyakan apakah baterai bisa disewa atau harus beli putus, lalu menanyakan biaya bulanan jika disewa. Ini men… |
| B-05 | Kekhawatiran SOH baterai di bawah 80% + booking dikonfirmasi | baterai | baterai | — | charging_jarak | Tidak | terklasifikasi | Prospek menanyakan keamanan baterai di bawah 80% dan keawetan baterai untuk jarak tempuh harian 40 km. Pertanyaan juga … |
| B-06 | Biaya ganti baterai VF 3 + rekomendasi + booking selesai | baterai | baterai | harga, purnajual_jual_kembali | — | Tidak | terklasifikasi | Prospek menanyakan biaya ganti baterai dan program tukar tambah baterai lama, yang termasuk keraguan seputar baterai. |
| C-01 | Charging rumah 1300 VA + rekomendasi + permintaan sales | charging_jarak | charging_jarak | — | — | Ya | terklasifikasi | Prospek menanyakan kecukupan daya listrik rumah 1300 VA untuk charging VF 5 dan lama waktu pengisian di rumah. Keduanya… |
| C-02 | Range luar kota 300 km + booking diajukan | charging_jarak | charging_jarak | baterai | — | Tidak | terklasifikasi | Prospek menanyakan jarak tempuh VF 6 untuk perjalanan luar kota 300 km dan dampak AC terhadap jarak tempuh. Keduanya te… |
| C-03 | SPKLU jarang & waktu charging DC + permintaan sales | charging_jarak | charging_jarak | — | — | Ya | terklasifikasi | Prospek menanyakan ketersediaan SPKLU, opsi charge di rumah, dan lama pengisian DC di mall. Semua pertanyaan tersebut t… |
| C-04 | Charge colokan rumah biasa + rekomendasi + permintaan sales | charging_jarak | charging_jarak | baterai | — | Tidak | terklasifikasi | Prospek menanyakan apakah VF 3 bisa di-charge di rumah dengan colokan listrik biasa dan apakah perlu pasang charger khu… |
| C-05 | Waktu charging DC VF 6 + booking dikonfirmasi | charging_jarak | charging_jarak | baterai | baterai | Ya | terklasifikasi | Prospek menanyakan waktu pengisian DC dan dampak pengisian penuh terhadap baterai. Keduanya termasuk kategori charging … |
| C-06 | Jarak harian 80 km perlu charge tiap hari? + booking diajukan | charging_jarak | charging_jarak | — | — | Ya | terklasifikasi | Prospek menanyakan frekuensi pengisian daya harian dan mingguan di rumah terkait jarak tempuh harian. Ini termasuk kera… |
| P-01 | Bengkel resmi di Surabaya + permintaan sales | purnajual_jual_kembali | purnajual_jual_kembali | — | — | Ya | terklasifikasi | Prospek menanyakan ketersediaan bengkel resmi di Surabaya serta lokasi dan jaringan bengkel untuk servis rutin. Ini men… |
| P-02 | Nilai jual kembali VF 5 + rekomendasi + permintaan sales | purnajual_jual_kembali | purnajual_jual_kembali | harga | — | Tidak | terklasifikasi | Prospek menanyakan nilai jual kembali VF 5 setelah 5 tahun dan stabilitas harga jual kembali EV VinFast. Kedua pertanya… |
| P-03 | Ketersediaan suku cadang + booking dikonfirmasi | purnajual_jual_kembali | purnajual_jual_kembali | — | — | Ya | terklasifikasi | Prospek menanyakan ketersediaan suku cadang dan estimasi waktu tunggu spare part impor, yang termasuk keraguan purnajua… |
| P-04 | Program trade-in + permintaan sales | purnajual_jual_kembali | harga | harga | — | Tidak | terklasifikasi | Prospek menanyakan program tukar tambah dan cara penilaian harga mobil lama untuk trade-in, yang berkaitan dengan harga… |
| P-05 | Garansi kendaraan & layanan purna jual + booking diajukan | purnajual_jual_kembali | purnajual_jual_kembali | — | — | Ya | terklasifikasi | Prospek menanyakan garansi kendaraan, layanan purna jual, dan prosedur klaim garansi di dealer. Pertanyaan tersebut ter… |
| P-06 | Biaya servis berkala vs bengkel umum + rekomendasi + permintaan sales | purnajual_jual_kembali | purnajual_jual_kembali | harga | — | Tidak | terklasifikasi | Prospek menanyakan biaya servis berkala dibanding bengkel umum dan apakah servis non-resmi memengaruhi garansi. Keduany… |
| H-01 | Budget 300 juta tidak dapat model + rekomendasi tidak_ada_model + permintaan sa… | harga | harga | — | — | Ya | terklasifikasi | Prospek menanyakan kecocokan budget 300 juta dengan VF 5 dan meminta model lain yang lebih murah. Keraguan berfokus pad… |
| H-02 | Promo akhir tahun VF 6 + booking diajukan | harga | harga | — | — | Ya | terklasifikasi | Prospek menanyakan promo/diskon akhir tahun dan potongan harga tambahan untuk pembayaran cash. Kedua pertanyaan tersebu… |
| H-03 | Cicilan VF 5 + permintaan sales | harga | harga | — | — | Ya | terklasifikasi | Prospek menanyakan besaran cicilan VF 5 dengan DP 20% dan program kredit bunga rendah, yang termasuk topik harga. |
| H-04 | Biaya kepemilikan EV vs bensin + rekomendasi + permintaan sales | harga | harga | charging_jarak | purnajual_jual_kembali | Tidak | terklasifikasi | Prospek menanyakan biaya kepemilikan, pengeluaran listrik, dan servis per bulan, yang termasuk kategori harga dan purna… |
| H-05 | Banding harga VF 6 Plus vs VF 7 Eco + booking batal | harga | harga | — | — | Ya | terklasifikasi | Prospek menanyakan selisih harga OTR VF 6 Plus dan VF 7 Eco serta model yang masuk dengan budget 520 juta. Keraguan ber… |
| H-06 | Harga sudah termasuk pajak/asuransi? + permintaan sales | harga | harga | — | — | Ya | terklasifikasi | Prospek menanyakan apakah harga OTR sudah termasuk pajak, asuransi, dan biaya pengiriman, serta biaya tambahan yang per… |
| L-01 | Pilihan warna VF 3 + booking diajukan | lainnya | lainnya | — | — | Ya | terklasifikasi | Prospek hanya menanyakan ketersediaan warna VF 3 dan lama inden warna tertentu, yang tidak termasuk kategori keraguan y… |
| L-02 | Ukuran bagasi untuk stroller + rekomendasi + permintaan sales | lainnya | lainnya | — | — | Ya | terklasifikasi | Pertanyaan prospek hanya tentang kapasitas bagasi dan ruang kursi belakang VF 5, yang tidak termasuk kategori keraguan … |
| L-03 | Jadwal test drive akhir pekan + booking diajukan | lainnya | lainnya | — | — | Ya | terklasifikasi | Prospek hanya menanyakan prosedur test drive di dealer akhir pekan dan apakah perlu janji dulu. Data tidak menunjukkan … |
| L-04 | Fitur keselamatan VF 6 + rekomendasi + booking dikonfirmasi | lainnya | lainnya | — | — | Ya | terklasifikasi | Prospek menanyakan fitur keselamatan seperti airbag dan sensor parkir, yang tidak termasuk kategori keraguan yang terse… |
| L-05 | Kenyamanan interior VF 7 untuk perjalanan jauh + permintaan sales | lainnya | lainnya | — | — | Ya | terklasifikasi | Prospek menanyakan kenyamanan interior dan kebisingan kabin VF 7, yang tidak termasuk kategori keraguan yang tersedia. … |
| L-06 | Cocok untuk pengendara mobil pertama + booking batal + permintaan sales | lainnya | lainnya | — | — | Ya | terklasifikasi | Pertanyaan prospek tentang kecocokan VF 5 untuk pengendara pemula dan kemudahan parkir tidak termasuk kategori keraguan… |

## Catatan

- Exact match himpunan kategori membandingkan `{kategori_utama} ∪ kategori_lain` prediksi dengan label manual; ini dilaporkan sebagai metrik tambahan, bukan ambang lulus.
- Jika status `gagal`, berarti LLM gagal/retry habis dan aplikasi memakai fallback (`kategori_utama = lainnya`, `model_version = fallback-rule-v1`); hasil fallback tetap dihitung sebagai prediksi.
- Hasil mentah lengkap tersimpan di `evaluasi-klasifikasi.json`.
