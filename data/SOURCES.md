# Sumber Data — `data/models.json`

Tanggal pengambilan semua data: **29 Desember 2026**.

Aturan yang dipakai:
- Hanya halaman resmi `vinfastauto.id` dan brosur/leaflet resmi yang ditautkan dari halaman tersebut (domain `vingroup.widen.net` atau `static-cms-prod.vinfastauto.id`).
- Angka yang tidak dipublikasikan di sumber resmi ditulis `null` dan dicatat di bagian [Field `null`](#field-null-dan-alasannya) — tidak ada angka yang dikarang.
- Semua jarak tempuh memakai standar **NEDC** (tidak ada angka WLTP di sumber resmi Indonesia).
- Harga di `/price-list` adalah harga **"From / mulai" OTR indikatif Jakarta** dan dapat berubah; bukan harga final per dealer.

## Daftar sumber

| Kode | Jenis | Sumber | URL |
|---|---|---|---|
| S-01 | Halaman resmi | Price list resmi (harga OTR dengan baterai & tanpa baterai) | https://vinfastauto.id/id/price-list |
| S-02 | Halaman resmi | VF 3 | https://vinfastauto.id/id/node/87 |
| S-03 | Brosur resmi | VF 3 — `250708_VFID_VF3_Brochure.pdf` (ditautkan dari S-02) | https://vingroup.widen.net/view/pdf/mpkpijjedj/250708_VFID_VF3_Brochure.pdf?t.download=true&u=bqijsb |
| S-04 | Halaman resmi | VF 5 | https://vinfastauto.id/id/vf5 |
| S-05 | Brosur resmi | VF 5 — `250623_VFIN_VF5_Brochure.pdf` (ditautkan dari https://vinfastauto.id/en/vf5) | https://vingroup.widen.net/view/pdf/vvtwssglhq/250623_VFIN_VF5_Brochure.pdf?t.download=true&u=bqijsb |
| S-06 | Halaman resmi | VF e34 | https://vinfastauto.id/id/vfe34 |
| S-07 | Brosur resmi | VF e34 — `250623_VFIN_VFe34_Brochure_.pdf` (ditautkan dari S-06) | https://vingroup.widen.net/view/pdf/t79oif0zve/250623_VFIN_VFe34_Brochure_.pdf?t_download=true&u=bqijsb |
| S-08 | Halaman resmi | VF 6 | https://vinfastauto.id/id/vf6 |
| S-09 | Brosur resmi | VF 6 — `VFIN_20250620_VF-6-Brochure.pdf` (ditautkan dari S-08) | https://vingroup.widen.net/view/pdf/md3ls4l5em/VFIN_20250620_VF-6-Brochure.pdf?t.download=true&u=bqijsb |
| S-10 | Halaman resmi | VF 7 | https://vinfastauto.id/id/vf7 |
| S-11 | Halaman resmi | Limo Green | https://vinfastauto.id/id/limo-green |
| S-12 | Leaflet resmi | Limo Green — `LEAFLET LIMOGREEN - high.pdf` (ditautkan dari S-11) | https://static-cms-prod.vinfastauto.id/cms-vinfast-indo/LEAFLET/LEAFLET%20LIMOGREEN%20-%20high.pdf |
| S-13 | Halaman resmi | VF MPV 7 | https://vinfastauto.id/id/vf-mpv7 |
| S-14 | Leaflet resmi | VF MPV 7 — `LEAFLET MPV7 - high.pdf` (ditautkan dari S-13) | https://static-cms-prod.vinfastauto.id/cms-vinfast-indo/LEAFLET/LEAFLET%20MPV7%20-%20high.pdf |

Catatan: halaman VF 3 tidak berada di `/id/vf3` (404) melainkan di `/id/node/87`. Halaman VF 7 tidak memiliki brosur resmi yang tertaut — tombol "Download Product Book" di S-10 berisi tautan `#` kosong.

## Sumber tiap angka per model

Semua harga (`harga_otr` dan `harga_tanpa_baterai`) berasal dari **S-01**. Semua `standar_jarak` = NEDC dari sumber yang dirujuk pada kolom jarak tempuh.

| Model (slug) | Kursi | Jarak tempuh (NEDC) | Baterai (kWh) | Daya AC (kW) | Charging DC | `gambar_url` | `deskripsi` |
|---|---|---|---|---|---|---|---|
| VF 3 (`vf-3`) | 4 — S-02, S-03 | 215 km — S-03 (bagian spesifikasi; S-02 tidak mencantumkan angka) | 18,6 (usable) — S-03 | `null` (S-03 hanya menyebut portable charger 3 kW) | 36 menit 10%–70% — S-02, S-03 | S-02 | S-02, S-03 |
| VF 5 Eco (`vf-5-eco`) | 5 — S-05 | 260 km — S-04 ("< 260 km", dipakai batas atas); S-05 menulis 268 km | 29,6 — S-05 | `null` | 32 menit 0%–70% — S-04 | S-04 | S-04 |
| VF e34 (`vf-e34`) | 5 — S-06, S-07 | 318 km — S-06, S-07 | 41,9 (usable) — S-07 hlm. 11 | 7,4 (home charger) — S-07 hlm. 11 (portable charger 3,5 kW) | 27 menit 10%–70% — S-07 hlm. 9 (S-06 hanya "27 menit") | S-06 | S-06, S-07 |
| VF 6 Eco (`vf-6-eco`) | 5 — S-09 hlm. 14 | 470 km — S-08, S-09 | 59,6 — S-08, S-09 | 11 — S-08 ("hingga 11 kW"); S-09 hlm. 12 menulis 7,2 kW (lihat Konflik) | 25 menit 10%–70% — S-08, S-09 (rapid charger min. 150 kW) | S-08 | S-08, S-09 |
| VF 6 Plus (`vf-6-plus`) | 5 — S-09 hlm. 14 | 430 km — S-08, S-09 | 59,6 — S-08, S-09 | 11 — S-08; S-09 hlm. 12 menulis 7,2 kW (lihat Konflik) | 25 menit 10%–70% — S-08, S-09 | S-08 | S-08, S-09 |
| VF 7 Eco (`vf-7-eco`) | `null` | 430 km — S-10 | 59,6 — S-10 | `null` | 25 menit 10%–70% — S-10 | S-10 | S-10 |
| VF 7 Plus (`vf-7-plus`) | `null` | 471 km — S-10 (tabel spesifikasi) | 70,8 — S-10 | `null` | 28 menit 10%–70% — S-10 | S-10 | S-10 |
| Limo Green (`limo-green`) | 7 — S-11 ("7-seater") | 450 km — S-11, S-12 | 60,2 — S-11 | `null` | 30 menit 10%–70% — S-11; S-12 menulis "~ 30 menit" | S-11 | S-11 |
| VF MPV 7 (`vf-mpv-7`) | 7 — S-13 ("7-seater") | 450 km — S-13, S-14 | 60,2 — S-13 | `null` | 30 menit 10%–70% — S-13; S-14 menulis "~ 30 menit" | S-13 | S-13 |

Semua `gambar_url` sudah dicek dengan permintaan HTTP HEAD dan mengembalikan status 200.

## Dealer sampel nyata (30 Desember 2026)

`data/dealers.json` dan tabel `dealers` kini memakai 4 sampel dealer nyata (id baris lama dipertahankan agar relasi booking/sales tetap utuh):

| Dealer | Kota | Alamat | Telepon | Sumber |
|---|---|---|---|---|
| VinFast Jakarta Selatan | Jakarta Selatan | Tendean Square, Jl. Wolter Monginsidi | +62-789-1234-573 | Oto.com dealer directory |
| VinFast Alto Cengkareng | Jakarta Barat | Jl. Bojong Raya No. 178A, Rawa Buaya | 0811-1303-5007 | vinfastofficialjakarta.com |
| OMA VinFast Setiabudi | Bandung | Jl. Dr. Setiabudi No. 106, Gegerkalong | +62-813-2182-8262 | omavinfast.com |
| VinFast Surabaya Wiyung | Surabaya | Jl. Raya Wiyung No. 484, Babatan | belum tersedia | Oto.com dealer directory |
| VinFast Denpasar | Bali | Jl. Gatot Subroto Barat No. 500, Padangsambian Kaja, Denpasar Barat | 0878-0014-7888 | vinfastbali.com & halaman test drive resmi vinfastauto.id |

Jam operasional yang dipakai untuk slot booking adalah contoh simulasi (08.00–17.00) dan bukan jam resmi terverifikasi kecuali OMA Setiabudi (08.00–17.00).

## Pembaruan data daya AC & kursi (30 Desember 2026)

Field `daya_ac_kw` dan `kursi` yang sebelumnya `null` dilengkapi dari sumber resmi/terpercaya:

| Model | Field | Nilai | Sumber |
|---|---|---|---|
| VF 3 | `daya_ac_kw` | 3 kW | Brosur resmi VF 3 (portable charger 3 kW) |
| VF 5 Eco | `daya_ac_kw` | 7,4 kW | Artikel dealer resmi/Astra Otoshop; halaman resmi Indonesia belum mencantumkan |
| VF 7 Eco, VF 7 Plus | `daya_ac_kw` | 7,2 kW | Halaman resmi VinFast Vietnam `vinfastauto.com/vn_vi/dat-coc-xe-dien-vf7` |
| VF 7 Eco, VF 7 Plus | `kursi` | 5 | Halaman resmi VinFast Vietnam `vinfastauto.com/vn_vi/dat-coc-xe-dien-vf7` |
| Limo Green | `daya_ac_kw` | 6,9 kW | Halaman/brosur resmi VinFast Vietnam |
| VF MPV 7 | `daya_ac_kw` | 6,9 kW | Halaman resmi VinFast Vietnam `vinfastauto.com/vn_vi/dat-coc-xe-vf-mpv7` |

Catatan: halaman resmi Indonesia (`vinfastauto.id`) tidak mencantumkan daya AC untuk sebagian model; sumber alternatif resmi Vietnam/dealer digunakan dan dicatat di `catatan_charging`.

## Field `null` dan alasannya

| Field | Model | Alasan |
|---|---|---|
| `varian` | VF 3, VF e34, Limo Green, VF MPV 7 | Sumber resmi hanya menjual satu varian tanpa nama varian terpisah. |
| `kursi` | VF 7 Eco, VF 7 Plus | Halaman resmi S-10 tidak mencantumkan jumlah kursi; brosur VF 7 tidak tersedia (tautan "Download Product Book" kosong). |
| `daya_ac_kw` | VF 3, VF 5 Eco, VF 7 Eco, VF 7 Plus, Limo Green, VF MPV 7 | Sumber resmi tidak mencantumkan daya AC onboard. VF 3 hanya menyebut portable charger 3 kW; halaman/leaflet lain tidak menyebut daya AC. |
| `daya_dc_kw` | Semua 9 model | Sumber resmi hanya mencantumkan waktu dan rentang charging DC, bukan daya DC maksimum kendaraan. |
| `konsumsi_kwh_per_100km` | Semua 9 model | Tidak dipublikasikan di halaman model maupun brosur resmi. |

Field yang **tidak** null untuk semua model: `slug`, `nama`, `harga_otr`, `harga_tanpa_baterai`, `jarak_tempuh_km`, `standar_jarak`, `baterai_kwh`, `waktu_charging_dc_menit`, `rentang_charging_dc`, `gambar_url`, `deskripsi`, `sumber_url`, `diambil_pada`, `aktif`.

`catatan_jarak` dan `catatan_charging` boleh `null` bila tidak ada catatan; saat ini `catatan_jarak` terisi untuk VF 3, VF 5, VF 7 Plus, dan `catatan_charging` terisi untuk semua model.

## Ketidaksesuaian antar sumber resmi

| Model | Field | Nilai A | Nilai B | Keputusan |
|---|---|---|---|---|
| VF 3 | `jarak_tempuh_km` | Halaman S-02 tidak mencantumkan angka | Brosur S-03: 215 km NEDC | Pakai 215 dari brosur; dicatat di `catatan_jarak`. |
| VF 5 | `jarak_tempuh_km` | Halaman S-04: "< 260 km" NEDC | Brosur S-05: 268 km NEDC | Pakai 260 (batas atas halaman resmi); dicatat di `catatan_jarak`. |
| VF 5 | `waktu_charging_dc_menit` | Halaman S-04: 0%–70% dalam 32 menit | Brosur S-05 (edisi 2025) tidak mencantumkan waktu charging maupun daya AC/DC | Pakai 32 menit 0%–70% dari halaman resmi; dicatat di `catatan_charging`. |
| VF 6 (Eco & Plus) | `daya_ac_kw` | Halaman S-08: "hingga 11 kW" | Brosur S-09 hlm. 12: onboard AC charger maks. 7,2 kW | Pakai 11 kW sesuai halaman resmi/tabel; konflik dicatat di `catatan_charging`. |
| VF 7 Plus | `jarak_tempuh_km` | Tabel spesifikasi S-10: 471 km NEDC | Banner halaman S-10: 496 km NEDC | Pakai 471 km dari tabel spesifikasi; dicatat di `catatan_jarak`. |
| VF 7 (Eco & Plus) | brosur | Tombol "Download Product Book" di S-10 bertautan `#` | Tidak ada brosur lain yang ditautkan dari halaman resmi | Tidak ada data brosur yang dipakai. |
| VF e34 | `waktu_charging_dc_menit` | Halaman S-06: "27 Menit" (tanpa rentang) | Brosur S-07 hlm. 9: 10%–70% dalam 27 menit | Pakai 27 menit dengan rentang 10%–70% dari brosur. |

## Catatan harga

- S-01 menampilkan harga sebagai **"From … IDR"** untuk setiap model.
- Harga adalah **OTR indikatif Jakarta** yang berlaku saat pengambilan (29 Desember 2026) dan dapat berubah sewaktu-waktu.
- Harga **dengan baterai** = `harga_otr`; harga **tanpa baterai** = `harga_tanpa_baterai` (skema sewa/langganan baterai).
- Harga final per dealer dapat berbeda (biaya pengiriman, aksesori, promo berjalan).
