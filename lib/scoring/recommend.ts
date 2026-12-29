import { formatDesimal, formatRupiah } from "../utils/format";
import {
  FLAG_DATA_BELUM_TERSEDIA,
  FLAG_KAPASITAS_TIDAK_CUKUP,
  FLAG_KURSI_KURANG_1,
  FLAG_PERLU_CHARGING,
  MAX_RECOMMENDATIONS,
  SCORE_WEIGHTS,
  SKOR_DATA_HILANG,
  BEBAN_KONTINU_PERSEN,
  FAKTOR_DAYA,
} from "./constants";

/**
 * Skor rekomendasi model — aturan deterministik PRD 5.3, tanpa LLM.
 * Modul ini murni (tanpa I/O) dan dipakai server (API) maupun type-only di UI.
 */

export type CarModelForScoring = {
  id: string;
  slug: string;
  nama: string;
  varian: string | null;
  harga_otr: number | null;
  harga_tanpa_baterai?: number | null;
  kursi: number | null;
  jarak_tempuh_km: number | null;
  standar_jarak?: string | null;
  baterai_kwh: number | null;
  daya_ac_kw: number | null;
  daya_dc_kw?: number | null;
  gambar_url?: string | null;
  deskripsi?: string | null;
  sumber_url?: string | null;
  diambil_pada?: string | null;
  aktif?: boolean;
};

export type RecommendationInput = {
  budget: number;
  jarak_harian_km: number;
  penumpang: number;
  daya_rumah_va: number;
};

export type PerhitunganFaktor = {
  /** daya rumah usable (kW) = VA × 0,8 ÷ 1000 */
  usable_kw: number;
  /** efisiensi (km/kWh) = range ÷ baterai_kwh */
  efisiensi_km_per_kwh: number | null;
  /** daya efektif (kW) = min(usable_kw, daya_ac_kw) */
  daya_efektif_kw: number | null;
  /** estimasi jam isi = jarak_harian ÷ (daya_efektif × efisiensi) */
  jam_isi: number | null;
  /** rasio range ÷ max(jarak_harian, 10) */
  rasio_jarak: number | null;
};

export type ScoredModel = {
  model: CarModelForScoring;
  skor_total: number;
  skor_budget: number;
  skor_jarak: number;
  skor_penumpang: number;
  skor_daya: number;
  flags: string[];
  perhitungan: PerhitunganFaktor;
};

export type ScoringResult = {
  status: "ok" | "tidak_ada_model";
  items: ScoredModel[];
  /** Harga termurah di antara model aktif (null bila tidak ada model aktif). */
  harga_termurah: number | null;
  /** Pesan jelas untuk status tidak_ada_model. */
  pesan: string | null;
};

export type SumberAlasan = "llm" | "template";

export type RecommendationResultItem = ScoredModel & {
  rank: number;
  alasan: string;
  sumber_alasan: SumberAlasan;
};

export type RecommendationResponse = {
  id: string | null;
  saved: boolean;
  status: "ok" | "tidak_ada_model";
  input: RecommendationInput;
  items: RecommendationResultItem[];
  pesan: string | null;
  harga_termurah: number | null;
  model_version: string | null;
  warning?: string;
};

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function addFlag(flags: string[], flag: string) {
  if (!flags.includes(flag)) flags.push(flag);
}

/** Skor faktor budget: semua kandidat eligible (harga ≤ budget) mendapat 100. */
export function hitungSkorBudget(harga: number | null, budget: number): number {
  // Semua kandidat sudah lolos eligibility (harga ≤ budget) sehingga selalu 100.
  void harga;
  void budget;
  return 100;
}

/** Skor faktor jarak harian (0–100) + flag bila perlu pengisian > 1× sehari. */
export function hitungSkorJarak(
  range: number | null,
  jarakHarianKm: number,
  flags: string[],
): { skor: number; rasio: number | null } {
  if (range === null || !Number.isFinite(range)) {
    addFlag(flags, FLAG_DATA_BELUM_TERSEDIA);
    return { skor: SKOR_DATA_HILANG, rasio: null };
  }
  const rasio = range / Math.max(jarakHarianKm, 10);
  if (rasio >= 3) return { skor: 100, rasio };
  if (rasio >= 2) return { skor: 80, rasio };
  if (rasio >= 1.5) return { skor: 60, rasio };
  if (rasio >= 1) return { skor: 30, rasio };
  addFlag(flags, FLAG_PERLU_CHARGING);
  return { skor: 0, rasio };
}

/** Skor faktor penumpang (0–100) + flag kursi kurang 1 / kapasitas tidak cukup. */
export function hitungSkorPenumpang(
  kursi: number | null,
  penumpang: number,
  flags: string[],
): number {
  if (kursi === null || !Number.isFinite(kursi)) {
    addFlag(flags, FLAG_DATA_BELUM_TERSEDIA);
    return SKOR_DATA_HILANG;
  }
  if (kursi >= penumpang) return 100;
  if (kursi === penumpang - 1) {
    addFlag(flags, FLAG_KURSI_KURANG_1);
    return 25;
  }
  addFlag(flags, FLAG_KAPASITAS_TIDAK_CUKUP);
  return 0;
}

/** Skor faktor daya listrik rumah (0–100) berdasarkan estimasi jam pengisian. */
export function hitungSkorDaya(params: {
  dayaRumahVa: number;
  dayaAcKw: number | null;
  range: number | null;
  bateraiKwh: number | null;
  jarakHarianKm: number;
  flags: string[];
}): {
  skor: number;
  usable_kw: number;
  efisiensi_km_per_kwh: number | null;
  daya_efektif_kw: number | null;
  jam_isi: number | null;
} {
  const usable_kw = (params.dayaRumahVa * (BEBAN_KONTINU_PERSEN / 100)) / 1000;

  const efisiensi =
    params.range !== null &&
    params.bateraiKwh !== null &&
    Number.isFinite(params.range) &&
    Number.isFinite(params.bateraiKwh) &&
    params.bateraiKwh > 0
      ? params.range / params.bateraiKwh
      : null;

  if (
    params.dayaAcKw === null ||
    !Number.isFinite(params.dayaAcKw) ||
    efisiensi === null ||
    efisiensi <= 0 ||
    usable_kw <= 0
  ) {
    addFlag(params.flags, FLAG_DATA_BELUM_TERSEDIA);
    return {
      skor: SKOR_DATA_HILANG,
      usable_kw,
      efisiensi_km_per_kwh: efisiensi,
      daya_efektif_kw: null,
      jam_isi: null,
    };
  }

  const daya_efektif_kw = Math.min(usable_kw, params.dayaAcKw);
  if (daya_efektif_kw <= 0) {
    addFlag(params.flags, FLAG_DATA_BELUM_TERSEDIA);
    return {
      skor: SKOR_DATA_HILANG,
      usable_kw,
      efisiensi_km_per_kwh: efisiensi,
      daya_efektif_kw: null,
      jam_isi: null,
    };
  }

  const jam_isi = params.jarakHarianKm / (daya_efektif_kw * efisiensi);
  let skor: number;
  if (jam_isi <= 2) skor = 100;
  else if (jam_isi <= 4) skor = 80;
  else if (jam_isi <= 8) skor = 60;
  else if (jam_isi <= 12) skor = 30;
  else skor = 10;

  return {
    skor,
    usable_kw,
    efisiensi_km_per_kwh: efisiensi,
    daya_efektif_kw,
    jam_isi,
  };
}

/** Hitung skor satu model (model diasumsikan sudah eligible). */
export function evaluateModel(
  model: CarModelForScoring,
  input: RecommendationInput,
): ScoredModel {
  const flags: string[] = [];

  const skor_budget = hitungSkorBudget(model.harga_otr, input.budget);
  const jarak = hitungSkorJarak(model.jarak_tempuh_km, input.jarak_harian_km, flags);
  const skor_jarak = jarak.skor;
  const skor_penumpang = hitungSkorPenumpang(model.kursi, input.penumpang, flags);
  const daya = hitungSkorDaya({
    dayaRumahVa: input.daya_rumah_va,
    dayaAcKw: model.daya_ac_kw,
    range: model.jarak_tempuh_km,
    bateraiKwh: model.baterai_kwh,
    jarakHarianKm: input.jarak_harian_km,
    flags,
  });
  const skor_daya = daya.skor;

  const skor_total = round2(
    SCORE_WEIGHTS.budget * skor_budget +
      SCORE_WEIGHTS.jarak * skor_jarak +
      SCORE_WEIGHTS.penumpang * skor_penumpang +
      SCORE_WEIGHTS.daya * skor_daya,
  );

  return {
    model,
    skor_total,
    skor_budget,
    skor_jarak,
    skor_penumpang,
    skor_daya,
    flags,
    perhitungan: {
      usable_kw: daya.usable_kw,
      efisiensi_km_per_kwh: daya.efisiensi_km_per_kwh,
      daya_efektif_kw: daya.daya_efektif_kw,
      jam_isi: daya.jam_isi,
      rasio_jarak: jarak.rasio,
    },
  };
}

/** Pesan jelas saat tidak ada model aktif yang harganya ≤ budget. */
export function buildNoModelMessage(hargaTermurah: number | null): string {
  if (hargaTermurah === null) {
    return "Tidak ada model VinFast yang sesuai dengan budget Anda. Belum ada model aktif yang tersedia saat ini.";
  }
  return `Tidak ada model VinFast yang sesuai dengan budget Anda. Harga model termurah saat ini ${formatRupiah(
    hargaTermurah,
  )}. Anda dapat menaikkan budget atau berkonsultasi dengan sales.`;
}

/**
 * Fungsi utama skor rekomendasi:
 * 1. eligibility: model aktif dengan harga ≤ budget;
 * 2. tidak ada kandidat → tidak_ada_model + harga termurah (tanpa skor/LLM);
 * 3. hitung 4 faktor, total berbobot, urutkan skor desc → harga asc → id asc;
 * 4. ambil maksimal 3.
 */
export function recommendModels(
  models: CarModelForScoring[],
  input: RecommendationInput,
): ScoringResult {
  const active = models.filter((m) => m.aktif === true);
  const hargaTermurah = active.reduce<number | null>((min, m) => {
    if (typeof m.harga_otr !== "number" || !Number.isFinite(m.harga_otr)) return min;
    return min === null || m.harga_otr < min ? m.harga_otr : min;
  }, null);

  const eligible = active.filter(
    (m) => typeof m.harga_otr === "number" && m.harga_otr <= input.budget,
  );

  if (eligible.length === 0) {
    return {
      status: "tidak_ada_model",
      items: [],
      harga_termurah: hargaTermurah,
      pesan: buildNoModelMessage(hargaTermurah),
    };
  }

  const scored = eligible.map((model) => evaluateModel(model, input));
  scored.sort((a, b) => {
    if (b.skor_total !== a.skor_total) return b.skor_total - a.skor_total;
    const hargaA = a.model.harga_otr ?? Number.POSITIVE_INFINITY;
    const hargaB = b.model.harga_otr ?? Number.POSITIVE_INFINITY;
    if (hargaA !== hargaB) return hargaA - hargaB;
    return a.model.id < b.model.id ? -1 : a.model.id > b.model.id ? 1 : 0;
  });

  return {
    status: "ok",
    items: scored.slice(0, MAX_RECOMMENDATIONS),
    harga_termurah: hargaTermurah,
    pesan: null,
  };
}

/**
 * Alasan template (fallback saat LLM gagal/timeout), disusun hanya dari data
 * faktor yang dihitung aturan. Contoh bentuk:
 * "Harga Rp 404.200.000 masuk budget (84% dari budget Rp 480.000.000), ...".
 */
export function buildFallbackReason(item: ScoredModel, input: RecommendationInput): string {
  const { model, flags, perhitungan } = item;
  const parts: string[] = [];

  const harga = model.harga_otr;
  if (harga !== null && input.budget > 0) {
    const persen = Math.round((harga / input.budget) * 100);
    parts.push(
      `Harga ${formatRupiah(harga)} masuk budget (${persen}% dari budget ${formatRupiah(input.budget)})`,
    );
  } else {
    parts.push("Harga belum tersedia");
  }

  const range = model.jarak_tempuh_km;
  if (range === null) {
    parts.push("data jarak tempuh belum tersedia");
  } else if (flags.includes(FLAG_PERLU_CHARGING)) {
    parts.push(
      `jarak tempuh ${range} km (NEDC) belum menutupi kebutuhan ${input.jarak_harian_km} km/hari sehingga perlu pengisian lebih dari sekali sehari`,
    );
  } else if (item.skor_jarak >= 100) {
    parts.push(`jarak tempuh ${range} km (NEDC) cukup untuk ${input.jarak_harian_km} km/hari`);
  } else if (item.skor_jarak >= 60) {
    parts.push(`jarak tempuh ${range} km (NEDC) memadai untuk ${input.jarak_harian_km} km/hari`);
  } else {
    parts.push(
      `jarak tempuh ${range} km (NEDC) masih cukup untuk ${input.jarak_harian_km} km/hari dengan pengisian rutin`,
    );
  }

  const kursi = model.kursi;
  if (kursi === null) {
    parts.push("data jumlah kursi belum tersedia");
  } else if (item.skor_penumpang >= 100) {
    parts.push(`${kursi} kursi sesuai ${input.penumpang} penumpang`);
  } else if (flags.includes(FLAG_KURSI_KURANG_1)) {
    parts.push(`${kursi} kursi kurang 1 dari ${input.penumpang} penumpang`);
  } else {
    parts.push(`${kursi} kursi tidak cukup untuk ${input.penumpang} penumpang`);
  }

  if (perhitungan.jam_isi !== null && perhitungan.daya_efektif_kw !== null) {
    parts.push(
      `pengisian di rumah ±${formatDesimal(perhitungan.jam_isi)} jam (daya efektif ${formatDesimal(
        perhitungan.daya_efektif_kw,
        2,
      )} kW)`,
    );
  } else {
    parts.push("data daya AC belum tersedia sehingga faktor daya listrik dinilai netral");
  }

  return `${parts.join(", ")}.`;
}

export { FAKTOR_DAYA };
