/**
 * Validasi pasca-jawaban chatbot (PRD 5.2), murni tanpa I/O agar mudah diuji:
 *
 * 1. Sitasi: setiap `[Sn]` harus merujuk chunk yang ada di konteks, dan
 *    jawaban `terjawab` wajib punya minimal 1 sitasi.
 * 2. Angka: setiap angka rupiah ("Rp…"), persen ("…%"), dan jarak ("…km") di
 *    jawaban harus muncul di salah satu chunk yang disitasi.
 */

export type CitationCheck = {
  ok: boolean;
  /** Nomor sumber unik yang dirujuk, urut kemunculan (1-based). */
  cited: number[];
  /** Nomor sumber yang di luar rentang konteks. */
  invalid: number[];
  reason?: string;
};

export function extractCitationNumbers(answer: string): number[] {
  const result: number[] = [];
  const regex = /\[S(\d+)\]/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(answer)) !== null) {
    result.push(Number.parseInt(match[1], 10));
  }
  return result;
}

export function checkCitations(answer: string, chunkCount: number): CitationCheck {
  const all = extractCitationNumbers(answer);
  const cited: number[] = [];
  const invalid: number[] = [];

  for (const n of all) {
    if (n < 1 || n > chunkCount) {
      if (!invalid.includes(n)) invalid.push(n);
    } else if (!cited.includes(n)) {
      cited.push(n);
    }
  }

  if (all.length === 0) {
    return { ok: false, cited, invalid, reason: "jawaban tidak mencantumkan sitasi [S1]…[S5]" };
  }
  if (invalid.length > 0) {
    return {
      ok: false,
      cited,
      invalid,
      reason: `sitasi di luar konteks: ${invalid.map((n) => `[S${n}]`).join(", ")}`,
    };
  }
  if (cited.length === 0) {
    return { ok: false, cited, invalid, reason: "tidak ada sitasi yang valid" };
  }
  return { ok: true, cited, invalid };
}

/** Normalisasi teks untuk pencocokan angka: lowercase, tanpa spasi. */
export function normalizeForNumberMatch(text: string): string {
  return text.toLowerCase().replace(/\s+/g, "");
}

/**
 * Ambil semua angka ber-unit yang wajib berdasar: Rp…, …%, …km.
 * Mengembalikan bentuk ternormalisasi (mis. "rp230.130.000", "80%", "470km").
 */
export function extractGroundedNumbers(answer: string): string[] {
  const found: string[] = [];
  const add = (raw: string) => {
    // Buang titik/koma pemisah kalimat di ekor (mis. "Rp 230.130.000, diskon").
    const norm = normalizeForNumberMatch(raw).replace(/[.,]+$/, "");
    if (norm && !found.includes(norm)) found.push(norm);
  };

  const rupiah = /\brp\.?\s*[0-9][0-9.,]*/gi;
  let match: RegExpExecArray | null;
  while ((match = rupiah.exec(answer)) !== null) add(match[0]);

  const percent = /[0-9]+(?:[.,][0-9]+)?\s*%/g;
  while ((match = percent.exec(answer)) !== null) add(match[0]);

  const km = /[0-9]+(?:[.,][0-9]+)?\s*km\b/gi;
  while ((match = km.exec(answer)) !== null) add(match[0]);

  return found;
}

export type NumberCheck = {
  ok: boolean;
  missing: string[];
};

/**
 * Setiap angka ber-unit di jawaban harus muncul di salah satu chunk yang
 * disitasi. `citedTexts` = isi chunk yang disitasi (gabungan atau per chunk).
 */
export function checkNumbers(answer: string, citedTexts: string[]): NumberCheck {
  const numbers = extractGroundedNumbers(answer);
  if (numbers.length === 0) return { ok: true, missing: [] };

  const corpus = normalizeForNumberMatch(citedTexts.join("\n"));
  const missing = numbers.filter((n) => !corpus.includes(n));
  return { ok: missing.length === 0, missing };
}
