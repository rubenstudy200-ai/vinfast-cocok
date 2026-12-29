/**
 * Simulasi biaya kepemilikan EV vs mobil bensin (PRD 5.5).
 * Murni, tanpa I/O; seluruh angka adalah estimasi edukatif dengan asumsi
 * yang dapat diubah pengguna. Tidak termasuk penyusutan, asuransi, pajak,
 * ban, dan nilai jual kembali.
 */

export const BIAYA_DEFAULTS = {
  /** Asumsi tarif PLN (Rp/kWh) — dapat diubah pengguna. */
  tarifListrikPerKwh: 1444.7,
  /** Asumsi harga bensin (Rp/liter) — dapat diubah pengguna. */
  hargaBensinPerLiter: 10_000,
  /** Asumsi konsumsi bensin (L/100 km) — dapat diubah pengguna. */
  konsumsiBensinPer100Km: 8,
  /** Asumsi servis tahunan EV (Rp) — dapat diubah pengguna. */
  servisTahunanEv: 1_500_000,
  /** Asumsi servis tahunan mobil bensin (Rp) — dapat diubah pengguna. */
  servisTahunanBensin: 3_500_000,
  /** Asumsi losses pengisian 10% (faktor 1,1) — konstanta rumus PRD. */
  asumsiLossPersen: 10,
  hariPerBulan: 30,
  bulanPerTahun: 12,
  tahunProyeksi: 5,
} as const;

export type BiayaInput = {
  bateraiKwh: number;
  rangeKm: number;
  kmPerHari: number;
  tarifListrikPerKwh: number;
  hargaBensinPerLiter: number;
  konsumsiBensinPer100Km: number;
  servisTahunanEv: number;
  servisTahunanBensin: number;
};

export type BiayaHasil = {
  kwhPerKm: number;
  /** Energi listrik EV per bulan (Rp). */
  energiEvPerBulan: number;
  /** Biaya BBM mobil bensin per bulan (Rp). */
  bbmPerBulan: number;
  servisEvPerBulan: number;
  servisBensinPerBulan: number;
  /** Total biaya EV per bulan (energi + servis EV). */
  evPerBulan: number;
  evPerTahun: number;
  evLimaTahun: number;
  /** Total biaya bensin per bulan (BBM + servis bensin). */
  bensinPerBulan: number;
  bensinPerTahun: number;
  bensinLimaTahun: number;
  penghematanPerBulan: number;
  penghematanPerTahun: number;
  penghematanLimaTahun: number;
  /** True bila EV lebih murah dari bensin selama 5 tahun. */
  evLebihHemat: boolean;
};

export const BIAYA_FIELD_LABELS: Record<
  Exclude<keyof BiayaInput, "bateraiKwh" | "rangeKm">,
  string
> = {
  kmPerHari: "Jarak tempuh harian (km)",
  tarifListrikPerKwh: "Tarif listrik (Rp/kWh)",
  hargaBensinPerLiter: "Harga bensin (Rp/liter)",
  konsumsiBensinPer100Km: "Konsumsi bensin (L/100 km)",
  servisTahunanEv: "Servis tahunan EV (Rp)",
  servisTahunanBensin: "Servis tahunan bensin (Rp)",
};

/** Validasi seluruh input simulasi; mengembalikan pesan error atau null bila valid. */
export function validasiBiayaInput(input: BiayaInput): string | null {
  const entries: Array<[keyof BiayaInput, string]> = [
    ["bateraiKwh", "Kapasitas baterai"],
    ["rangeKm", "Jarak tempuh"],
    ["kmPerHari", "Jarak tempuh harian"],
    ["tarifListrikPerKwh", "Tarif listrik"],
    ["hargaBensinPerLiter", "Harga bensin"],
    ["konsumsiBensinPer100Km", "Konsumsi bensin"],
    ["servisTahunanEv", "Servis tahunan EV"],
    ["servisTahunanBensin", "Servis tahunan bensin"],
  ];
  for (const [key, label] of entries) {
    const value = input[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      return `${label} harus berupa angka lebih dari 0.`;
    }
  }
  return null;
}

/**
 * Hitung simulasi biaya sesuai rumus PRD 5.5:
 * - kwh_per_km = (baterai_kwh ÷ range_km) × 1,1
 * - Energi EV/bulan = km_per_hari × 30 × kwh_per_km × tarif_listrik
 * - BBM/bulan = km_per_hari × 30 × (konsumsi_bensin ÷ 100) × harga_bensin
 * - Servis/bulan = servis_tahunan ÷ 12
 * - Total 5 tahun = (energi + servis) × 60; Penghematan = total bensin − total EV
 */
export function hitungBiayaKepemilikan(input: BiayaInput): BiayaHasil {
  const lossFactor = 1 + BIAYA_DEFAULTS.asumsiLossPersen / 100;
  const kwhPerKm = (input.bateraiKwh / input.rangeKm) * lossFactor;

  const energiEvPerBulan =
    input.kmPerHari *
    BIAYA_DEFAULTS.hariPerBulan *
    kwhPerKm *
    input.tarifListrikPerKwh;
  const bbmPerBulan =
    input.kmPerHari *
    BIAYA_DEFAULTS.hariPerBulan *
    (input.konsumsiBensinPer100Km / 100) *
    input.hargaBensinPerLiter;

  const servisEvPerBulan = input.servisTahunanEv / BIAYA_DEFAULTS.bulanPerTahun;
  const servisBensinPerBulan =
    input.servisTahunanBensin / BIAYA_DEFAULTS.bulanPerTahun;

  const evPerBulan = energiEvPerBulan + servisEvPerBulan;
  const bensinPerBulan = bbmPerBulan + servisBensinPerBulan;

  const evPerTahun = evPerBulan * BIAYA_DEFAULTS.bulanPerTahun;
  const bensinPerTahun = bensinPerBulan * BIAYA_DEFAULTS.bulanPerTahun;
  const evLimaTahun = evPerBulan * 60;
  const bensinLimaTahun = bensinPerBulan * 60;
  const penghematanLimaTahun = bensinLimaTahun - evLimaTahun;

  return {
    kwhPerKm,
    energiEvPerBulan,
    bbmPerBulan,
    servisEvPerBulan,
    servisBensinPerBulan,
    evPerBulan,
    evPerTahun,
    evLimaTahun,
    bensinPerBulan,
    bensinPerTahun,
    bensinLimaTahun,
    penghematanPerBulan: bensinPerBulan - evPerBulan,
    penghematanPerTahun: bensinPerTahun - evPerTahun,
    penghematanLimaTahun,
    evLebihHemat: penghematanLimaTahun > 0,
  };
}
