import { describe, expect, it } from "vitest";
import { buildOrTsQuery, extractKeywords } from "@/lib/rag/query";
import {
  checkCitations,
  checkNumbers,
  extractCitationNumbers,
  extractGroundedNumbers,
} from "@/lib/rag/validation";
import {
  CHAT_RATE_LIMIT_PER_HOUR,
  isChatRateLimited,
  rateLimitSince,
} from "@/lib/chat/limits";
import { klasifikasiProspek } from "@/lib/ai/classification";

describe("query retrieval leksikal (OR, tanpa stopword)", () => {
  it("mempertahankan kata tanya & kata umum (tanpa daftar stopword)", () => {
    const keywords = extractKeywords("Kalau mau beli VF 5 harganya berapa ya?");
    expect(keywords).toEqual(["kalau", "mau", "beli", "vf", "5", "harganya", "berapa", "ya"]);
    expect(buildOrTsQuery("Kalau mau beli VF 5 harganya berapa ya?")).toBe(
      "kalau | mau | beli | vf | 5 | harganya | berapa | ya",
    );
  });

  it("menggabungkan kata kunci dengan OR, bukan AND", () => {
    const q = buildOrTsQuery("Berapa jarak tempuh VF 5?");
    expect(q).toBe("berapa | jarak | tempuh | vf | 5");
    expect(q).toContain(" | ");
    expect(q).not.toContain("&");
  });

  it("membuang tanda baca & karakter sintaks tsquery", () => {
    const q = buildOrTsQuery("harga (VF 5) & promo | diskon! 'test' : *");
    expect(q).toBe("harga | vf | 5 | promo | diskon | test");
  });

  it("deduplikasi kata kunci dan lowercase", () => {
    expect(extractKeywords("Harga HARGA harga VF vf")).toEqual(["harga", "vf"]);
  });

  it("mengembalikan string kosong bila tidak ada kata kunci", () => {
    expect(buildOrTsQuery("??? !!!")).toBe("");
    expect(buildOrTsQuery("   ")).toBe("");
  });
});

describe("validasi sitasi", () => {
  it("mengekstrak nomor sitasi [Sn]", () => {
    expect(extractCitationNumbers("Jarak 260 km [S1]. Harga Rp 230 juta [S2][S1].")).toEqual([
      1, 2, 1,
    ]);
  });

  it("lolos bila semua sitasi dalam rentang konteks dan minimal satu", () => {
    const res = checkCitations("Jawaban [S2] dan [S1].", 3);
    expect(res.ok).toBe(true);
    expect(res.cited).toEqual([2, 1]);
    expect(res.invalid).toEqual([]);
  });

  it("gagal bila tidak ada sitasi", () => {
    const res = checkCitations("Jawaban tanpa sumber.", 3);
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/sitasi/i);
  });

  it("gagal bila sitasi di luar konteks", () => {
    const res = checkCitations("Jawaban [S1] dan [S4].", 3);
    expect(res.ok).toBe(false);
    expect(res.invalid).toEqual([4]);
    expect(res.reason).toContain("[S4]");
  });

  it("gagal untuk [S0]", () => {
    const res = checkCitations("Jawaban [S0].", 3);
    expect(res.ok).toBe(false);
    expect(res.invalid).toEqual([0]);
  });

  it("menerima sitasi case-insensitive", () => {
    expect(checkCitations("Jawaban [s1].", 2).ok).toBe(true);
  });
});

describe("validasi angka (Rp, %, km) terhadap chunk yang disitasi", () => {
  const chunks = [
    "VF 5 Eco: harga OTR Rp 230.130.000, jarak tempuh 260 km (NEDC), baterai 18,6 kWh.",
    "Garansi baterai 8 tahun atau 160.000 km dengan jaminan 70% kapasitas.",
  ];

  it("mengekstrak angka ber-unit", () => {
    expect(
      extractGroundedNumbers("Harga Rp 230.130.000, diskon 10%, jarak 260 km."),
    ).toEqual(["rp230.130.000", "10%", "260km"]);
  });

  it("lolos bila angka muncul di chunk yang disitasi (format spasi berbeda)", () => {
    const answer = "Harga VF 5 Rp230.130.000 dan jarak tempuhnya 260 km [S1].";
    expect(checkNumbers(answer, [chunks[0]])).toEqual({ ok: true, missing: [] });
  });

  it("lolos untuk persen yang ada di chunk yang disitasi", () => {
    expect(checkNumbers("Kapasitas terjamin 70% [S2].", [chunks[1]])).toEqual({
      ok: true,
      missing: [],
    });
  });

  it("gagal bila angka karangan tidak ada di chunk yang disitasi", () => {
    const res = checkNumbers("Harga promo Rp 150.000.000 dan diskon 25% [S1].", [chunks[0]]);
    expect(res.ok).toBe(false);
    expect(res.missing).toContain("rp150.000.000");
    expect(res.missing).toContain("25%");
  });

  it("gagal bila angka hanya ada di chunk lain yang tidak disitasi", () => {
    const res = checkNumbers("Jarak tempuh 260 km [S2].", [chunks[1]]);
    expect(res.ok).toBe(false);
    expect(res.missing).toEqual(["260km"]);
  });

  it("lolos bila jawaban tidak memuat angka ber-unit", () => {
    expect(checkNumbers("Garansi baterai berlaku selama delapan tahun [S2].", [chunks[1]])).toEqual({
      ok: true,
      missing: [],
    });
  });
});

describe("rate limit chat", () => {
  it("membatasi 20 pesan per jam per pengguna", () => {
    expect(CHAT_RATE_LIMIT_PER_HOUR).toBe(20);
    expect(isChatRateLimited(0)).toBe(false);
    expect(isChatRateLimited(19)).toBe(false);
    expect(isChatRateLimited(20)).toBe(true);
    expect(isChatRateLimited(21)).toBe(true);
  });

  it("rateLimitSince = 1 jam sebelum waktu sekarang", () => {
    const now = Date.UTC(2026, 11, 29, 12, 0, 0);
    expect(rateLimitSince(now)).toBe("2026-12-29T11:00:00.000Z");
  });
});

describe("stub klasifikasi (Langkah 6)", () => {
  it("klasifikasiProspek mengembalikan null", async () => {
    await expect(klasifikasiProspek("user-id")).resolves.toBeNull();
  });
});
