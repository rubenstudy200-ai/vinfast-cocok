/**
 * Pembentuk query retrieval leksikal (PRD 5.2).
 *
 * - Kata kunci diambil dari pertanyaan TANPA daftar stopword (kata tanya dan
 *   kata umum tetap dipakai).
 * - Kata kunci digabung dengan OR: `kata1 | kata2 | kata3 | ...` untuk
 *   `to_tsquery('simple', ...)`.
 * - Hanya karakter alfanumerik yang dipertahankan agar aman dari sintaks
 *   tsquery (`&`, `|`, `!`, `(`, `)`, `:`, `*`, kutip).
 */

const MAX_KEYWORDS = 40;

/** Pecah pertanyaan menjadi kata kunci (lowercase, alfanumerik, tanpa stopword). */
export function extractKeywords(question: string): string[] {
  const tokens = question
    .toLowerCase()
    .normalize("NFKC")
    .split(/[^a-z0-9]+/i)
    .map((token) => token.trim())
    // Kata 1 huruf dibuang, tetapi angka tetap dipakai (mis. "VF 5" vs "VF 6").
    .filter((token) => token.length >= 2 || /^\d+$/.test(token));

  const unique: string[] = [];
  for (const token of tokens) {
    if (!unique.includes(token)) unique.push(token);
    if (unique.length >= MAX_KEYWORDS) break;
  }
  return unique;
}

/**
 * Bentuk string tsquery OR dari pertanyaan, mis.
 * "Kalau mau beli VF 5 harganya berapa ya?" -> "kalau | mau | beli | vf | 5 | harganya | berapa | ya".
 * Mengembalikan string kosong bila tidak ada kata kunci.
 */
export function buildOrTsQuery(question: string): string {
  return extractKeywords(question).join(" | ");
}

/**
 * Normalisasi ejaan model agar cocok dengan dokumen resmi:
 * "vf5" -> "vf 5", "vf-6" -> "vf 6", "vfe34" -> "vf e34",
 * "vfmpv7" -> "vf mpv 7", "limo-green" -> "limo green".
 */
export function normalizeQuestion(question: string): string {
  return question
    .toLowerCase()
    .normalize("NFKC")
    .replace(/\bvfe\s*-?\s*(\d+)\b/g, "vf e$1")
    .replace(/\bvf\s*-?\s*mpv\s*-?\s*(\d+)\b/g, "vf mpv $1")
    .replace(/\bvfmpv\s*-?\s*(\d+)\b/g, "vf mpv $1")
    .replace(/\bvf\s*-?\s*(\d+)\b/g, "vf $1")
    .replace(/\blimo\s*-?\s*green\b/g, "limo green")
    .replace(/\bv[-\s]?green\b/g, "vgreen")
    .replace(/\bapabedanya\b/g, "apa bedanya");
}

/** Sinonim domain (tetap leksikal, tanpa embedding) agar pertanyaan awam cocok dengan istilah dokumen. */
const DOMAIN_SYNONYMS: Record<string, readonly string[]> = {
  charge: ["pengisian", "charger", "daya", "listrik"],
  charging: ["pengisian", "charger", "daya", "listrik"],
  ngecas: ["pengisian", "charger", "daya", "listrik"],
  cas: ["pengisian", "charger", "daya", "listrik"],
  mengisi: ["pengisian", "charger"],
  mengcharge: ["pengisian", "charger"],
  daya: ["listrik", "charger", "pengisian"],
  va: ["daya", "listrik", "pengisian"],
  listrik: ["daya", "pengisian", "charger"],
  servis: ["servis", "perawatan"],
  service: ["servis", "perawatan"],
  perawatan: ["servis", "perawatan"],
  buyback: ["buyback", "jaminan", "kembali"],
  rvg: ["buyback", "jaminan"],
  kembali: ["buyback", "jaminan", "jual"],
  aman: ["keselamatan", "fitur", "garansi"],
  keamanan: ["keselamatan", "fitur", "garansi"],
  keselamatan: ["keselamatan", "fitur", "airbag"],
  beda: ["varian", "spesifikasi", "fitur"],
  bedanya: ["varian", "spesifikasi", "fitur"],
  perbedaan: ["varian", "spesifikasi", "fitur"],
  perbandingan: ["varian", "spesifikasi", "fitur"],
  bandingkan: ["varian", "spesifikasi", "fitur"],
  vs: ["varian", "spesifikasi", "fitur"],
  garansi: ["garansi", "jaminan"],
  jaminan: ["garansi", "jaminan"],
  jarak: ["jarak", "tempuh", "km"],
  tempuh: ["jarak", "tempuh", "km"],
  baterai: ["baterai", "kwh"],
  penumpang: ["kursi"],
  kursi: ["kursi"],
  bagasi: ["bagasi", "liter"],
  dimensi: ["dimensi", "mm"],
  tenaga: ["tenaga", "hp", "kw"],
  torsi: ["torsi", "nm"],
  akselerasi: ["akselerasi", "detik"],
  fitur: ["fitur", "keselamatan", "airbag"],
  interior: ["kursi", "dimensi", "bagasi"],
  harganya: ["harga"],
  biayanya: ["biaya", "harga"],
  servisnya: ["servis", "perawatan"],
  garansinya: ["garansi", "jaminan"],
  jaraknya: ["jarak", "tempuh"],
  baterainya: ["baterai", "kwh"],
  perusahaannya: ["perusahaan", "profil"],
  perusahaan: ["perusahaan", "profil", "vinfast"],
  profil: ["profil", "perusahaan"],
  tentang: ["tentang", "profil"],
  sejarah: ["sejarah", "profil", "perusahaan"],
  asal: ["asal", "perusahaan"],
  masuk: ["masuk", "indonesia"],
  indonesia: ["indonesia", "vinfast"],
  vingroup: ["vingroup", "perusahaan"],
  vgreen: ["green", "pengisian", "gratis", "promo", "charging"],
};

const MAX_EXPANDED_KEYWORDS = 70;

/** Kata kunci pertanyaan yang dinormalisasi + sinonim domain (OR). */
export function extractExpandedKeywords(question: string): string[] {
  const base = extractKeywords(normalizeQuestion(question));
  const result = [...base];
  for (const token of base) {
    const extra = DOMAIN_SYNONYMS[token];
    if (!extra) continue;
    for (const word of extra) {
      if (!result.includes(word)) result.push(word);
      if (result.length >= MAX_EXPANDED_KEYWORDS) return result;
    }
  }
  return result;
}

/** String tsquery OR yang diperluas untuk retrieval (dipakai retrieveChunks). */
export function buildRetrievalTsQuery(question: string): string {
  return extractExpandedKeywords(question).join(" | ");
}

/** Entitas model yang disebut di pertanyaan (judul dokumen resmi + pola deteksi). */
const MODEL_ENTITIES: ReadonlyArray<{ title: string; pattern: RegExp }> = [
  { title: "VinFast VF e34", pattern: /\bvf e34\b/ },
  { title: "VinFast VF MPV 7", pattern: /\bvf mpv 7\b/ },
  { title: "VinFast Limo Green", pattern: /\blimo green\b/ },
  { title: "VinFast VF 3", pattern: /\bvf 3\b/ },
  { title: "VinFast VF 5", pattern: /\bvf 5\b/ },
  { title: "VinFast VF 6", pattern: /\bvf 6\b/ },
  { title: "VinFast VF 7", pattern: /\bvf 7\b/ },
];

export function detectModelEntities(question: string): string[] {
  const n = normalizeQuestion(question);
  return MODEL_ENTITIES.filter((m) => m.pattern.test(n)).map((m) => m.title);
}
