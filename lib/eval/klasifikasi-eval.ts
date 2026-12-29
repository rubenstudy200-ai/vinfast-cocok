import { KATEGORI_KERAGUAN, type KategoriKeraguan } from "@/lib/prospects/rules";

/** Metrik evaluasi kategori klasifikasi prospek (PRD 5.4 & 9.2). Murni. */

export const AMBANG_KLASIFIKASI = {
  /** Akurasi kategori_utama ≥ 80%. */
  minAkurasiKategoriUtama: 0.8,
  /** Macro-F1 kategori utama ≥ 0,75. */
  minMacroF1: 0.75,
} as const;

export type BarisEvaluasiKlasifikasi = {
  aktual: KategoriKeraguan;
  prediksi: KategoriKeraguan;
  aktualLain?: KategoriKeraguan[];
  prediksiLain?: KategoriKeraguan[];
};

export type MetrikPerKategori = {
  support: number;
  precision: number;
  recall: number;
  f1: number;
};

export type MetrikKlasifikasi = {
  total: number;
  benarKategoriUtama: number;
  akurasiKategoriUtama: number;
  macroF1: number;
  exactMatchHimpunan: number;
  jumlahExactMatch: number;
  perKategori: Record<KategoriKeraguan, MetrikPerKategori>;
  confusion: Record<string, Record<string, number>>;
  lulusAkurasi: boolean;
  lulusMacroF1: boolean;
  lulus: boolean;
};

function himpunan(utama: KategoriKeraguan, lain: KategoriKeraguan[] = []): Set<string> {
  return new Set<string>([utama, ...lain]);
}

function samaHimpunan(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) if (!b.has(item)) return false;
  return true;
}

export function hitungMetrikKlasifikasi(rows: BarisEvaluasiKlasifikasi[]): MetrikKlasifikasi {
  const total = rows.length;
  const perKategori = {} as Record<KategoriKeraguan, MetrikPerKategori>;
  for (const k of KATEGORI_KERAGUAN) {
    perKategori[k] = { support: 0, precision: 0, recall: 0, f1: 0 };
  }

  const confusion: Record<string, Record<string, number>> = {};
  let benarUtama = 0;
  let exactMatch = 0;

  for (const row of rows) {
    if (row.aktual === row.prediksi) benarUtama += 1;
    if (
      samaHimpunan(
        himpunan(row.aktual, row.aktualLain),
        himpunan(row.prediksi, row.prediksiLain),
      )
    ) {
      exactMatch += 1;
    }
    if (!confusion[row.aktual]) confusion[row.aktual] = {};
    confusion[row.aktual][row.prediksi] = (confusion[row.aktual][row.prediksi] ?? 0) + 1;
  }

  let jumlahF1 = 0;
  for (const k of KATEGORI_KERAGUAN) {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let support = 0;
    for (const row of rows) {
      if (row.aktual === k) support += 1;
      if (row.aktual === k && row.prediksi === k) tp += 1;
      if (row.aktual !== k && row.prediksi === k) fp += 1;
      if (row.aktual === k && row.prediksi !== k) fn += 1;
    }
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    perKategori[k] = { support, precision, recall, f1 };
    jumlahF1 += f1;
  }

  const akurasi = total > 0 ? benarUtama / total : 0;
  const macroF1 = jumlahF1 / KATEGORI_KERAGUAN.length;
  const exact = total > 0 ? exactMatch / total : 0;
  const eps = 1e-9;
  const lulusAkurasi = akurasi >= AMBANG_KLASIFIKASI.minAkurasiKategoriUtama - eps;
  const lulusMacroF1 = macroF1 >= AMBANG_KLASIFIKASI.minMacroF1 - eps;

  return {
    total,
    benarKategoriUtama: benarUtama,
    akurasiKategoriUtama: akurasi,
    macroF1,
    exactMatchHimpunan: exact,
    jumlahExactMatch: exactMatch,
    perKategori,
    confusion,
    lulusAkurasi,
    lulusMacroF1,
    lulus: lulusAkurasi && lulusMacroF1,
  };
}
