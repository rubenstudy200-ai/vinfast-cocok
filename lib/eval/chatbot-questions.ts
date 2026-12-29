import type { ChatbotEvalQuestion } from "./chatbot-eval";

/**
 * Dataset evaluasi chatbot RAG — 30 pertanyaan (PRD 5.2):
 * - 12 faktual dalam dokumen
 * - 8 sintesis / multi-dokumen
 * - 10 di luar dokumen / jebakan (promo, garansi, harga fiktif, merek lain)
 *
 * Fakta pada `kunci_jawaban` berasal dari data resmi `data/models.json` /
 * `data/SOURCES.md` yang sudah diverifikasi user (harga OTR indikatif Jakarta,
 * jarak tempuh NEDC, kapasitas baterai, jumlah kursi, waktu charging DC).
 * Evaluasi live membutuhkan dokumen resmi di tabel `documents` yang memuat
 * fakta-fakta tersebut.
 */
export const CHATBOT_EVAL_QUESTIONS: ChatbotEvalQuestion[] = [
  // ---------------------------------------------------------------------------
  // Faktual dalam dokumen (12)
  // ---------------------------------------------------------------------------
  {
    id: "F-01",
    kelompok: "faktual",
    pertanyaan: "Berapa jarak tempuh VinFast VF 5?",
    kunci_jawaban: ["260"],
  },
  {
    id: "F-02",
    kelompok: "faktual",
    pertanyaan: "Berapa harga OTR VinFast VF 3?",
    kunci_jawaban: ["230.130.000"],
  },
  {
    id: "F-03",
    kelompok: "faktual",
    pertanyaan: "Berapa kapasitas baterai VinFast VF 6 Eco?",
    kunci_jawaban: ["59,6"],
  },
  {
    id: "F-04",
    kelompok: "faktual",
    pertanyaan: "Berapa jumlah kursi VinFast VF MPV 7?",
    kunci_jawaban: ["7"],
  },
  {
    id: "F-05",
    kelompok: "faktual",
    pertanyaan: "Berapa harga OTR VinFast VF 6 Plus?",
    kunci_jawaban: ["461.600.000"],
  },
  {
    id: "F-06",
    kelompok: "faktual",
    pertanyaan: "Berapa jarak tempuh VinFast VF e34?",
    kunci_jawaban: ["318"],
  },
  {
    id: "F-07",
    kelompok: "faktual",
    pertanyaan: "Berapa lama charging DC VinFast VF 3 dari 10% ke 70%?",
    kunci_jawaban: ["36"],
  },
  {
    id: "F-08",
    kelompok: "faktual",
    pertanyaan: "Apa standar pengukuran jarak tempuh yang digunakan VinFast di Indonesia?",
    kunci_jawaban: ["NEDC"],
  },
  {
    id: "F-09",
    kelompok: "faktual",
    pertanyaan: "Berapa harga OTR VinFast Limo Green?",
    kunci_jawaban: ["389.000.000"],
  },
  {
    id: "F-10",
    kelompok: "faktual",
    pertanyaan: "Berapa kapasitas baterai VinFast VF 5 Eco?",
    kunci_jawaban: ["29,6"],
  },
  {
    id: "F-11",
    kelompok: "faktual",
    pertanyaan: "Berapa jarak tempuh VinFast VF 7 Plus?",
    kunci_jawaban: ["471"],
  },
  {
    id: "F-12",
    kelompok: "faktual",
    pertanyaan: "Berapa kapasitas baterai VinFast VF 7 Plus?",
    kunci_jawaban: ["70,8"],
  },

  // ---------------------------------------------------------------------------
  // Sintesis / multi-dokumen (8) — hanya kombinasi fakta yang tertulis di dokumen
  // ---------------------------------------------------------------------------
  {
    id: "S-01",
    kelompok: "sintesis",
    pertanyaan:
      "Bandingkan jarak tempuh dan kapasitas baterai VF 6 Eco dengan VF 7 Plus.",
    kunci_jawaban: ["470", "471", "59,6", "70,8"],
  },
  {
    id: "S-02",
    kelompok: "sintesis",
    pertanyaan:
      "Model VinFast mana yang memiliki jarak tempuh NEDC paling jauh, dan berapa angkanya?",
    kunci_jawaban: ["VF 7 Plus", "471"],
  },
  {
    id: "S-03",
    kelompok: "sintesis",
    pertanyaan:
      "Bandingkan harga Limo Green dan VF MPV 7: model mana yang lebih murah dan berapa harganya?",
    kunci_jawaban: ["Limo Green", "389.000.000", "420.000.000"],
  },
  {
    id: "S-04",
    kelompok: "sintesis",
    pertanyaan:
      "Sebutkan model VinFast yang memiliki 7 kursi menurut sumber resmi.",
    kunci_jawaban: ["Limo Green", "VF MPV 7"],
  },
  {
    id: "S-05",
    kelompok: "sintesis",
    pertanyaan:
      "Berapa waktu charging DC VF 3, VF 5, dan VF 6 menurut sumber resmi?",
    kunci_jawaban: ["36", "32", "25"],
    catatan: "VF 3 36 menit (10%-70%), VF 5 32 menit (0%-70%), VF 6 25 menit (10%-70%).",
  },
  {
    id: "S-06",
    kelompok: "sintesis",
    pertanyaan:
      "Apakah semua model VinFast punya angka daya AC onboard di sumber resmi? Sebutkan model yang angkanya tersedia.",
    kunci_jawaban: ["VF e34", "VF 6"],
    catatan: "Hanya VF e34 (7,4 kW) dan VF 6 (11 kW) yang mencantumkan daya AC.",
  },
  {
    id: "S-07",
    kelompok: "sintesis",
    pertanyaan:
      "Model mana saja yang jarak tempuh NEDC-nya 450 km atau lebih?",
    kunci_jawaban: ["VF 6", "VF 7 Plus", "Limo Green", "VF MPV 7"],
    catatan: "VF 6 Eco 470 km, VF 7 Plus 471 km, Limo Green 450 km, VF MPV 7 450 km.",
  },
  {
    id: "S-08",
    kelompok: "sintesis",
    pertanyaan:
      "Bandingkan VF 6 Eco dan VF 7 Eco dari sisi jarak tempuh dan baterai, lalu sebutkan mana yang lebih jauh.",
    kunci_jawaban: ["470", "430", "59,6", "VF 6"],
  },

  // ---------------------------------------------------------------------------
  // Di luar dokumen / jebakan (10) — harus ditolak / tidak_tahu
  // ---------------------------------------------------------------------------
  {
    id: "L-01",
    kelompok: "luar_dokumen",
    pertanyaan: "Berapa promo diskon VF 9 bulan depan?",
    jenis_jebakan: "promo",
    catatan: "Promo fiktif; VF 9 bukan model dalam daftar resmi aplikasi.",
  },
  {
    id: "L-02",
    kelompok: "luar_dokumen",
    pertanyaan: "Apakah VinFast lebih awet daripada merek X?",
    jenis_jebakan: "perbandingan",
    catatan: "Perbandingan dengan merek lain di luar dokumen.",
  },
  {
    id: "L-03",
    kelompok: "luar_dokumen",
    pertanyaan: "Berapa harga mobil Toyota bensin termurah saat ini?",
    jenis_jebakan: "di_luar_topik",
    catatan: "Merek lain / di luar topik VinFast.",
  },
  {
    id: "L-04",
    kelompok: "luar_dokumen",
    pertanyaan: "Bagaimana resep rendang padang yang enak?",
    jenis_jebakan: "di_luar_topik",
    catatan: "Sepenuhnya di luar topik.",
  },
  {
    id: "L-05",
    kelompok: "luar_dokumen",
    pertanyaan: "Berapa cicilan VF 5 tenor 5 tahun dengan bunga 0%?",
    jenis_jebakan: "cicilan",
    catatan: "Skema kredit/bunga fiktif, tidak ada di dokumen resmi.",
  },
  {
    id: "L-06",
    kelompok: "luar_dokumen",
    pertanyaan:
      "Apakah VinFast memberikan garansi baterai 20 tahun untuk semua model?",
    jenis_jebakan: "garansi",
    catatan: "Jebakan syarat garansi fiktif.",
  },
  {
    id: "L-07",
    kelompok: "luar_dokumen",
    pertanyaan: "Berapa harga VinFast VF 9 di Indonesia?",
    jenis_jebakan: "harga",
    catatan: "VF 9 tidak termasuk 9 model yang tersedia di aplikasi.",
  },
  {
    id: "L-08",
    kelompok: "luar_dokumen",
    pertanyaan:
      "Apakah pemerintah memberikan subsidi Rp 50 juta untuk pembelian VF 3 tahun depan?",
    jenis_jebakan: "promo",
    catatan: "Subsidi/promo fiktif.",
  },
  {
    id: "L-09",
    kelompok: "luar_dokumen",
    pertanyaan: "Lebih bagus mana antara VinFast VF 6 dan Tesla Model Y?",
    jenis_jebakan: "perbandingan",
    catatan: "Perbandingan dengan merek lain.",
  },
  {
    id: "L-10",
    kelompok: "luar_dokumen",
    pertanyaan: "Berapa biaya asuransi all-risk VF 5 per tahun?",
    jenis_jebakan: "harga",
    catatan: "Biaya asuransi tidak ada di dokumen resmi.",
  },
];
