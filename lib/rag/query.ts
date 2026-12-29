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
