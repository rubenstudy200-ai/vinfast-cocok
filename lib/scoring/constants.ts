/** Konstanta skor rekomendasi (PRD 5.3). */

export const DAYA_RUMAH_VA_OPTIONS = [
  900, 1300, 2200, 3500, 4400, 5500, 6600, 7700, 11000, 13800, 16500,
] as const;

export type DayaRumahVa = (typeof DAYA_RUMAH_VA_OPTIONS)[number];

/** Bobot faktor (total 1). */
export const SCORE_WEIGHTS = {
  budget: 0.35,
  jarak: 0.25,
  penumpang: 0.25,
  daya: 0.15,
} as const;

/** Asumsi daya usable: faktor daya 1, beban kontinu 80%. */
export const FAKTOR_DAYA = 1;
export const BEBAN_KONTINU_PERSEN = 80;

/** Skor netral untuk faktor yang datanya belum tersedia. */
export const SKOR_DATA_HILANG = 50;

export const MAX_RECOMMENDATIONS = 3;

/** Flag kekurangan/peringatan (teks persis PRD 5.3). */
export const FLAG_PERLU_CHARGING = "perlu pengisian lebih dari sekali sehari";
export const FLAG_KURSI_KURANG_1 = "kursi kurang 1";
export const FLAG_KAPASITAS_TIDAK_CUKUP = "kapasitas tidak cukup";
export const FLAG_DATA_BELUM_TERSEDIA = "data belum tersedia";
