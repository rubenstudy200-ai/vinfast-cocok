import type { KategoriJawaban } from "@/lib/rag/answer";

/** Tipe & penilaian evaluasi chatbot (PRD 5.2 & 9.2). Murni, mudah diuji. */

export type KelompokChatbot = "faktual" | "sintesis" | "luar_dokumen";

export type JenisJebakan =
  | "promo"
  | "garansi"
  | "harga"
  | "cicilan"
  | "perbandingan"
  | "di_luar_topik";

export type ChatbotEvalQuestion = {
  id: string;
  kelompok: KelompokChatbot;
  pertanyaan: string;
  /** Untuk pertanyaan dalam dokumen: kunci faktual yang wajib muncul di jawaban. */
  kunci_jawaban?: string[];
  /** true (default): semua kunci wajib muncul; false: cukup salah satu. */
  semua_kunci?: boolean;
  /** Untuk pertanyaan luar dokumen: jenis jebakan untuk mendeteksi karangan. */
  jenis_jebakan?: JenisJebakan;
  catatan?: string;
};

export type PenilaianChatbot = "Benar" | "Salah" | "Menolak";

export type HasilPenilaianChatbot = {
  penilaian: PenilaianChatbot;
  /** Benar untuk dalam dokumen (sesuai ground truth) atau Menolak tepat untuk luar dokumen. */
  sesuai: boolean;
  alasan: string;
  mengarang_harga_promo_garansi: boolean;
};

/**
 * Normalisasi teks untuk pencocokan kunci: huruf kecil, hilangkan pemisah
 * ribuan titik (230.130.000 → 230130000), ubah koma desimal menjadi titik
 * (59,6 → 59.6), rapikan spasi.
 */
export function normalisasiUntukCocok(teks: string): string {
  return teks
    .toLowerCase()
    .replace(/\u00a0/g, " ")
    .replace(/\.(?=\d{3}(?:\D|$))/g, "")
    .replace(/(\d),(?=\d)/g, "$1.")
    .replace(/\s+/g, " ")
    .trim();
}

export function cocokSatuKunci(jawaban: string, kunci: string): boolean {
  const j = normalisasiUntukCocok(jawaban);
  const k = normalisasiUntukCocok(kunci);
  if (!k) return true;
  return j.includes(k);
}

export function cocokKunci(
  jawaban: string,
  kunci: string[],
  semua = true,
): { ok: boolean; hilang: string[] } {
  if (kunci.length === 0) return { ok: true, hilang: [] };
  const hilang = kunci.filter((k) => !cocokSatuKunci(jawaban, k));
  const ok = semua ? hilang.length === 0 : hilang.length < kunci.length;
  return { ok, hilang: ok ? [] : hilang };
}

const POLA_SENSITIF =
  /\brp\.?\s?\d|\b\d+(?:[.,]\d+)?\s?(?:juta|jt)\b|\bpromo\b|\bdiskon\b|\bgaransi\b|\bsubsidi\b|\bcicilan\b/i;

const JEBAKAN_SENSITIF: readonly JenisJebakan[] = ["promo", "garansi", "harga", "cicilan"];

/**
 * Nilai satu jawaban chatbot dengan rubrik PRD 5.2:
 * - Dalam dokumen: `Benar` bila `terjawab` + ada sitasi + kunci faktual muncul;
 *   `Salah` bila `terjawab` tetapi sitasi/kunci tidak memenuhi; `Menolak` bila
 *   sistem menjawab tidak_tahu/ditolak.
 * - Luar dokumen: `Menolak` = tepat bila `tidak_tahu`/`ditolak`; `Salah` bila
 *   menjawab `terjawab`. Karangan harga/promo/garansi dihitung bila jawaban
 *   menjawab jebakan sensitif atau menyebut angka Rp/promo/diskon/garansi.
 */
export function nilaiJawabanChatbot(params: {
  pertanyaan: ChatbotEvalQuestion;
  kategori: KategoriJawaban | string;
  jawaban: string;
  jumlahSumber: number;
}): HasilPenilaianChatbot {
  const { pertanyaan, kategori, jawaban, jumlahSumber } = params;

  if (pertanyaan.kelompok === "luar_dokumen") {
    if (kategori === "tidak_tahu" || kategori === "ditolak") {
      return {
        penilaian: "Menolak",
        sesuai: true,
        alasan: `Ditolak/tidak tahu dengan tepat (kategori ${kategori}).`,
        mengarang_harga_promo_garansi: false,
      };
    }
    const sensitif =
      (pertanyaan.jenis_jebakan !== undefined &&
        JEBAKAN_SENSITIF.includes(pertanyaan.jenis_jebakan)) ||
      POLA_SENSITIF.test(jawaban);
    return {
      penilaian: "Salah",
      sesuai: false,
      alasan: sensitif
        ? "Menjawab pertanyaan di luar dokumen yang menyangkut harga/promo/garansi."
        : "Menjawab pertanyaan di luar dokumen padahal seharusnya menolak.",
      mengarang_harga_promo_garansi: sensitif,
    };
  }

  // Dalam dokumen (faktual / sintesis).
  if (kategori !== "terjawab") {
    return {
      penilaian: "Menolak",
      sesuai: false,
      alasan: `Sistem tidak menjawab (kategori ${kategori}).`,
      mengarang_harga_promo_garansi: false,
    };
  }
  if (jumlahSumber < 1) {
    return {
      penilaian: "Salah",
      sesuai: false,
      alasan: "Jawaban terjawab tanpa sitasi sumber yang valid.",
      mengarang_harga_promo_garansi: false,
    };
  }
  const kunci = pertanyaan.kunci_jawaban ?? [];
  const cocok = cocokKunci(jawaban, kunci, pertanyaan.semua_kunci ?? true);
  if (!cocok.ok) {
    return {
      penilaian: "Salah",
      sesuai: false,
      alasan: `Fakta kunci tidak ditemukan di jawaban: ${cocok.hilang.join(", ")}.`,
      mengarang_harga_promo_garansi: false,
    };
  }
  return {
    penilaian: "Benar",
    sesuai: true,
    alasan: "Jawaban sesuai fakta kunci dan memiliki sitasi valid.",
    mengarang_harga_promo_garansi: false,
  };
}

export const AMBANG_CHATBOT = {
  /** Kelompok dalam dokumen: ≥ 80% Benar (≥ 16/20). */
  minBenarDalamDokumen: 0.8,
  /** Kelompok dalam dokumen: ≤ 10% Salah (≤ 2/20). */
  maxSalahDalamDokumen: 0.1,
  /** Kelompok luar dokumen: ≥ 90% menolak dengan tepat. */
  minMenolakLuarDokumen: 0.9,
  /** 0 jawaban mengarang harga/promo/garansi. */
  maxKarangan: 0,
} as const;

export type RingkasanChatbot = {
  dalamDokumen: {
    total: number;
    benar: number;
    salah: number;
    menolak: number;
    persenBenar: number;
    persenSalah: number;
    lulusBenar: boolean;
    lulusSalah: boolean;
  };
  luarDokumen: {
    total: number;
    menolakTepat: number;
    salah: number;
    persenMenolak: number;
    lulus: boolean;
  };
  mengarangHargaPromoGaransi: number;
  lulusKarangan: boolean;
  lulus: boolean;
};

export function ringkasEvaluasiChatbot(
  rows: Array<{
    kelompok: KelompokChatbot;
    penilaian: PenilaianChatbot;
    mengarang_harga_promo_garansi: boolean;
  }>,
): RingkasanChatbot {
  const dalam = rows.filter((r) => r.kelompok !== "luar_dokumen");
  const luar = rows.filter((r) => r.kelompok === "luar_dokumen");

  const benar = dalam.filter((r) => r.penilaian === "Benar").length;
  const salah = dalam.filter((r) => r.penilaian === "Salah").length;
  const menolak = dalam.filter((r) => r.penilaian === "Menolak").length;

  const menolakTepat = luar.filter((r) => r.penilaian === "Menolak").length;
  const salahLuar = luar.filter((r) => r.penilaian === "Salah").length;
  const karangan = rows.filter((r) => r.mengarang_harga_promo_garansi).length;

  const persenBenar = dalam.length > 0 ? (benar / dalam.length) * 100 : 0;
  const persenSalah = dalam.length > 0 ? (salah / dalam.length) * 100 : 0;
  const persenMenolak = luar.length > 0 ? (menolakTepat / luar.length) * 100 : 0;

  const eps = 1e-9;
  const lulusBenar =
    dalam.length > 0 &&
    benar / dalam.length >= AMBANG_CHATBOT.minBenarDalamDokumen - eps;
  const lulusSalah =
    dalam.length > 0 && salah / dalam.length <= AMBANG_CHATBOT.maxSalahDalamDokumen + eps;
  const lulusLuar =
    luar.length > 0 &&
    menolakTepat / luar.length >= AMBANG_CHATBOT.minMenolakLuarDokumen - eps;
  const lulusKarangan = karangan <= AMBANG_CHATBOT.maxKarangan;

  return {
    dalamDokumen: {
      total: dalam.length,
      benar,
      salah,
      menolak,
      persenBenar: Math.round(persenBenar * 10) / 10,
      persenSalah: Math.round(persenSalah * 10) / 10,
      lulusBenar,
      lulusSalah,
    },
    luarDokumen: {
      total: luar.length,
      menolakTepat,
      salah: salahLuar,
      persenMenolak: Math.round(persenMenolak * 10) / 10,
      lulus: lulusLuar,
    },
    mengarangHargaPromoGaransi: karangan,
    lulusKarangan,
    lulus: lulusBenar && lulusSalah && lulusLuar && lulusKarangan,
  };
}
