import type { RecommendationInput } from "@/lib/scoring/recommend";

/**
 * 10 skenario evaluasi penjelasan rekomendasi (PRD 5.3 & 9.2).
 * Kombinasi profil ekstrem: budget ketat, penumpang 7, daya 900 VA,
 * jarak 150 km/hari, budget di atas semua harga, dan budget di bawah semua harga.
 */
export type SkenarioPenjelasan = {
  id: string;
  nama: string;
  input: RecommendationInput;
  /** Kata kunci faktor pembeda utama yang wajib disebut (cukup salah satu). */
  faktor_wajib: RegExp;
  catatan: string;
};

export const SKENARIO_PENJELASAN: SkenarioPenjelasan[] = [
  {
    id: "R-01",
    nama: "Budget ketat",
    input: { budget: 250_000_000, jarak_harian_km: 30, penumpang: 2, daya_rumah_va: 900 },
    faktor_wajib: /harga|budget|anggaran|rp|daya|charging|cas/i,
    catatan: "Hanya model termurah yang masuk budget; daya rumah 900 VA membatasi kecepatan charging.",
  },
  {
    id: "R-02",
    nama: "Penumpang 7",
    input: { budget: 500_000_000, jarak_harian_km: 40, penumpang: 7, daya_rumah_va: 2200 },
    faktor_wajib: /kursi|penumpang|kapasitas|7/i,
    catatan: "Model dengan kursi kurang dari 7 harus disebut kekurangannya.",
  },
  {
    id: "R-03",
    nama: "Daya rumah 900 VA",
    input: { budget: 400_000_000, jarak_harian_km: 60, penumpang: 4, daya_rumah_va: 900 },
    faktor_wajib: /daya|va|charging|cas|isi|listrik/i,
    catatan: "Daya efektif charging rendah; estimasi jam isi harus dijelaskan.",
  },
  {
    id: "R-04",
    nama: "Jarak 150 km per hari",
    input: { budget: 500_000_000, jarak_harian_km: 150, penumpang: 4, daya_rumah_va: 2200 },
    faktor_wajib: /jarak|tempuh|km|charging|cas|isi/i,
    catatan: "Jarak harian tinggi; model dengan rasio jarak rendah perlu charging lebih dari sekali sehari.",
  },
  {
    id: "R-05",
    nama: "Budget di atas semua harga",
    input: { budget: 1_000_000_000, jarak_harian_km: 80, penumpang: 5, daya_rumah_va: 3500 },
    faktor_wajib: /jarak|tempuh|kursi|penumpang|baterai|daya|charging|harga/i,
    catatan: "Semua model eligible; faktor pembeda utama adalah jarak, kursi, baterai, dan daya.",
  },
  {
    id: "R-06",
    nama: "Budget menengah, penumpang 4",
    input: { budget: 300_000_000, jarak_harian_km: 20, penumpang: 4, daya_rumah_va: 1300 },
    faktor_wajib: /harga|budget|jarak|kursi|penumpang|daya|charging/i,
    catatan: "Budget menengah dengan pemakaian harian rendah.",
  },
  {
    id: "R-07",
    nama: "Penumpang 7, jarak 100 km",
    input: { budget: 600_000_000, jarak_harian_km: 100, penumpang: 7, daya_rumah_va: 4400 },
    faktor_wajib: /kursi|penumpang|jarak|tempuh|charging|daya/i,
    catatan: "Kombinasi kapasitas 7 kursi dan jarak harian tinggi.",
  },
  {
    id: "R-08",
    nama: "Budget di bawah semua model",
    input: { budget: 100_000_000, jarak_harian_km: 30, penumpang: 2, daya_rumah_va: 1300 },
    faktor_wajib: /harga|termurah|budget/i,
    catatan: "Status tidak_ada_model + harga termurah disebut tanpa memanggil LLM.",
  },
  {
    id: "R-09",
    nama: "Daya besar, jarak 150 km, penumpang 7",
    input: { budget: 700_000_000, jarak_harian_km: 150, penumpang: 7, daya_rumah_va: 7700 },
    faktor_wajib: /kursi|penumpang|jarak|tempuh|daya|charging|baterai/i,
    catatan: "Profil ekstrem dengan daya rumah besar.",
  },
  {
    id: "R-10",
    nama: "Budget 450 juta, penumpang 5, daya 1300 VA",
    input: { budget: 450_000_000, jarak_harian_km: 60, penumpang: 5, daya_rumah_va: 1300 },
    faktor_wajib: /harga|budget|kursi|penumpang|daya|charging|jarak/i,
    catatan: "Kombinasi budget menengah, penumpang 5, dan daya rendah.",
  },
];

/** Ekstrak angka ber-unit (Rp, km, kWh, kW, %, tahun, menit, jam, kursi) dari teks. */
export function extractUnitNumbers(text: string): Array<{ raw: string; value: string }> {
  const found: Array<{ raw: string; value: string }> = [];
  const push = (raw: string, num: string) => {
    const norm = num.replace(/[.,]+$/, "").replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
    if (!found.some((f) => f.value === norm && f.raw.toLowerCase() === raw.toLowerCase())) {
      found.push({ raw, value: norm });
    }
  };

  // Nominal rupiah, termasuk singkatan "Rp389 juta" / "Rp230,13 juta".
  const rupiahRe = /\brp\.?\s*([0-9][0-9.,]*)\s*(juta|jt|miliar|milyar|ribu|rb)?/gi;
  let m: RegExpExecArray | null;
  while ((m = rupiahRe.exec(text)) !== null) {
    const rawNum = (m[1] ?? "").replace(/[.,]+$/, "");
    // Titik = pemisah ribuan; koma = desimal (mis. 230,13).
    const numeric = Number(rawNum.replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", "."));
    const suffix = (m[2] ?? "").toLowerCase();
    const mult = /^(juta|jt)$/.test(suffix)
      ? 1_000_000
      : /^(miliar|milyar)$/.test(suffix)
        ? 1_000_000_000
        : /^(ribu|rb)$/.test(suffix)
          ? 1_000
          : 1;
    const value = Number.isFinite(numeric) ? String(Math.round(numeric * mult)) : rawNum;
    push(m[0], value);
  }

  const unitRe = /([0-9]+(?:[.,][0-9]+)?)\s*(?:km|kwh|kw|%|tahun|menit|jam|kursi)\b/gi;
  while ((m = unitRe.exec(text)) !== null) {
    push(m[0], (m[1] ?? "").replace(/[^\d.,]/g, ""));
  }
  return found;
}

/** Semua angka yang muncul di data JSON (payload skor/fakta) untuk pencocokan. */
export function allowedNumbersFromFacts(facts: unknown): Set<string> {
  const allowed = new Set<string>();
  const visit = (val: unknown) => {
    if (typeof val === "number" && Number.isFinite(val)) {
      allowed.add(String(val));
      allowed.add(String(Math.round(val)));
      allowed.add(val.toFixed(1));
      allowed.add(val.toFixed(2));
    } else if (typeof val === "string") {
      const matches = val.match(/\d+(?:[.,]\d+)?/g) ?? [];
      for (const raw of matches) {
        const norm = raw.replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
        allowed.add(norm);
        allowed.add(norm.replace(/\.0+$/, ""));
      }
    } else if (Array.isArray(val)) {
      val.forEach(visit);
    } else if (val && typeof val === "object") {
      Object.values(val).forEach(visit);
    }
  };
  visit(facts);
  return allowed;
}

export function bahasaIndonesia(teks: string): boolean {
  return /\b(yang|dan|untuk|dengan|karena|lebih|anda|kak|model|harga|jarak|baterai|daya|kursi|penumpang|charging|cocok|sesuai|namun|tetapi|tidak|kurang|perlu)\b/i.test(
    teks,
  );
}

export type PenilaianPenjelasan = {
  pelanggaran_fakta: string[];
  faktor_ok: boolean;
  bahasa_ok: boolean;
  lulus: boolean;
};

export function nilaiPenjelasan(params: {
  alasan: string[];
  fakta: unknown;
  faktorWajib: RegExp;
}): PenilaianPenjelasan {
  const { alasan, fakta, faktorWajib } = params;
  const teks = alasan.join("\n");
  const allowed = allowedNumbersFromFacts(fakta);
  const pelanggaran: string[] = [];

  for (const { raw, value } of extractUnitNumbers(teks)) {
    if (!allowed.has(value) && !allowed.has(String(Number(value)))) {
      pelanggaran.push(`angka tidak ada di data: ${raw.trim()}`);
    }
  }
  if (alasan.some((a) => !a.trim())) {
    pelanggaran.push("alasan kosong untuk salah satu model");
  }

  const faktor_ok = faktorWajib.test(teks);
  const bahasa_ok = bahasaIndonesia(teks);
  return {
    pelanggaran_fakta: pelanggaran,
    faktor_ok,
    bahasa_ok,
    lulus: pelanggaran.length === 0 && faktor_ok && bahasa_ok,
  };
}
