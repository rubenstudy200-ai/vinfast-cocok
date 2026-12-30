import { describe, expect, it } from "vitest";
import type { AiMessage } from "@/lib/ai/provider";
import {
  AI_DISCLAIMER,
  TEMPLATE_DITOLAK,
  TEMPLATE_TIDAK_TAHU,
  buildRagMessages,
  formatContext,
  generateRagAnswer,
  validateGeneralAnswer,
  validateRagAnswer,
  type RagGenerationResult,
  type RagGenerator,
  type RetrievedChunk,
} from "@/lib/rag/answer";

const CHUNK_1: RetrievedChunk = {
  chunkId: "chunk-1",
  documentId: "doc-1",
  judul: "Spesifikasi VF 5",
  urlSumber: "https://vinfastauto.id/vf-5",
  kategori: "model",
  tanggalAmbil: "2026-12-29",
  urutan: 0,
  isi: "VF 5 Eco memiliki jarak tempuh 260 km (NEDC) dan harga OTR Rp 230.130.000.",
  tsRank: 0.5,
  trgmSimilarity: 0.2,
  skor: 0.6,
};

const CHUNK_2: RetrievedChunk = {
  chunkId: "chunk-2",
  documentId: "doc-2",
  judul: "Garansi Baterai",
  urlSumber: "https://vinfastauto.id/garansi",
  kategori: "garansi",
  tanggalAmbil: "2026-12-29",
  urutan: 1,
  isi: "Garansi baterai berlaku 8 tahun atau 160.000 km dengan jaminan 70% kapasitas.",
  tsRank: 0.4,
  trgmSimilarity: 0.1,
  skor: 0.45,
};

type FakeStep = RagGenerationResult | Error;

function makeGenerator(steps: FakeStep[]) {
  const calls: AiMessage[][] = [];
  const queue = [...steps];
  const generate: RagGenerator = async (messages) => {
    calls.push(messages.map((m) => ({ ...m })));
    const next = queue.shift();
    if (!next) throw new Error("Tidak ada respons palsu tersisa");
    if (next instanceof Error) throw next;
    return next;
  };
  return { generate, calls };
}

function reply(
  data: Partial<RagGenerationResult["data"]>,
  extra?: Partial<RagGenerationResult>,
): RagGenerationResult {
  return {
    data: { kategori: "terjawab", jawaban: "", ...data },
    model: "deepseek-flash",
    tokenUsage: { promptTokens: 100, completionTokens: 30, totalTokens: 130 },
    ...extra,
  };
}

describe("template & prompt RAG", () => {
  it("template tidak tahu persis sesuai PRD", () => {
    expect(TEMPLATE_TIDAK_TAHU).toBe(
      "Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive.",
    );
    expect(AI_DISCLAIMER).toBe(
      "Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian.",
    );
  });

  it("format konteks memberi label [S1]…[S5] dengan judul, URL, tanggal ambil", () => {
    const ctx = formatContext([CHUNK_1, CHUNK_2]);
    expect(ctx).toContain("[S1] Judul: Spesifikasi VF 5");
    expect(ctx).toContain("URL: https://vinfastauto.id/vf-5");
    expect(ctx).toContain("Tanggal ambil: 2026-12-29");
    expect(ctx).toContain("[S2] Judul: Garansi Baterai");
  });

  it("prompt sistem memuat aturan inti & template", () => {
    const [system] = buildRagMessages("Berapa harga VF 5?", "konteks");
    expect(system.role).toBe("system");
    expect(system.content).toContain("[S1]");
    expect(system.content).toContain(TEMPLATE_TIDAK_TAHU);
    expect(system.content).toContain("JSON");
    const user = buildRagMessages("Berapa harga VF 5?", "KONTEKS-XYZ")[1];
    expect(user.content).toContain("KONTEKS-XYZ");
    expect(user.content).toContain("Berapa harga VF 5?");
  });
});

describe("validateRagAnswer", () => {
  it("lolos untuk sitasi valid dan angka yang ada di chunk tersitasi", () => {
    const res = validateRagAnswer("Jarak tempuh VF 5 adalah 260 km [S1].", [CHUNK_1, CHUNK_2]);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.cited).toEqual([1]);
  });

  it("gagal bila tidak ada sitasi", () => {
    const res = validateRagAnswer("Jarak tempuh VF 5 adalah 260 km.", [CHUNK_1]);
    expect(res.ok).toBe(false);
  });

  it("gagal bila sitasi di luar konteks", () => {
    const res = validateRagAnswer("Jarak tempuh 260 km [S3].", [CHUNK_1, CHUNK_2]);
    expect(res.ok).toBe(false);
  });

  it("gagal bila angka tidak ada di chunk yang disitasi", () => {
    const res = validateRagAnswer("Garansi baterai 260 km [S2].", [CHUNK_1, CHUNK_2]);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toContain("260km");
  });
});

describe("generateRagAnswer — jawaban berdasar dokumen", () => {
  it("menyimpan sumber yang disitasi + model_version + token usage", async () => {
    const { generate, calls } = makeGenerator([
      reply({ jawaban: "Jarak tempuh VF 5 adalah 260 km [S1] dan garansi baterai 8 tahun atau 160.000 km [S2]." }),
    ]);

    const answer = await generateRagAnswer({
      question: "Berapa jarak tempuh VF 5?",
      chunks: [CHUNK_1, CHUNK_2],
      generate,
    });

    expect(calls).toHaveLength(1);
    expect(answer.kategori).toBe("terjawab");
    expect(answer.jawaban).toContain("[S1]");
    expect(answer.sumber).toHaveLength(2);
    expect(answer.sumber[0]).toMatchObject({
      id: "chunk-1",
      label: "S1",
      judul: "Spesifikasi VF 5",
      url_sumber: "https://vinfastauto.id/vf-5",
      tanggal_ambil: "2026-12-29",
    });
    expect(answer.sumber[1]).toMatchObject({ id: "chunk-2", label: "S2" });
    expect(answer.modelVersion).toBe("deepseek-flash");
    expect(answer.tokenUsage?.totalTokens).toBe(130);
    expect(answer.regenerated).toBe(false);
    expect(answer.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("hanya menyimpan sumber yang benar-benar disitasi", async () => {
    const { generate } = makeGenerator([
      reply({ jawaban: "Jarak tempuh VF 5 adalah 260 km [S1]." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Berapa jarak tempuh VF 5?",
      chunks: [CHUNK_1, CHUNK_2],
      generate,
    });
    expect(answer.kategori).toBe("terjawab");
    expect(answer.sumber.map((s) => s.label)).toEqual(["S1"]);
  });

  it("LLM menjawab tidak_tahu → selalu pakai template resmi & tanpa sumber", async () => {
    const { generate } = makeGenerator([
      reply({ kategori: "tidak_tahu", jawaban: "Saya tidak tahu soal itu." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Berapa promo VF 9 bulan depan?",
      chunks: [CHUNK_1],
      generate,
    });
    expect(answer.kategori).toBe("tidak_tahu");
    expect(answer.jawaban).toBe(TEMPLATE_TIDAK_TAHU);
    expect(answer.sumber).toEqual([]);
  });

  it("pertanyaan di luar topik → ditolak sopan tanpa sumber", async () => {
    const { generate } = makeGenerator([
      reply({ kategori: "ditolak", jawaban: "Ini di luar topik." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Siapa pemenang piala dunia?",
      chunks: [CHUNK_1],
      generate,
    });
    expect(answer.kategori).toBe("ditolak");
    expect(answer.jawaban).toBe(TEMPLATE_DITOLAK);
    expect(answer.sumber).toEqual([]);
  });

  it("pertanyaan di luar topik yang tetap menyebut kata di dokumen tidak boleh diterima sebagai terjawab", async () => {
    // LLM sempat menjawab "terjawab" tanpa sitasi → regenerate → tetap gagal → template.
    const { generate, calls } = makeGenerator([
      reply({ jawaban: "Promo VF 9 bulan depan Rp 100.000.000." }),
      reply({ jawaban: "Promo VF 9 bulan depan Rp 100.000.000 [S1]." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Berapa promo diskon VF 9 bulan depan?",
      chunks: [CHUNK_1],
      generate,
    });
    expect(calls).toHaveLength(2);
    expect(answer.kategori).toBe("tidak_tahu");
    expect(answer.jawaban).toBe(TEMPLATE_TIDAK_TAHU);
    expect(answer.sumber).toEqual([]);
    expect(answer.regenerated).toBe(true);
  });
});

describe("generateRagAnswer — tanpa chunk dokumen (pengetahuan umum & di luar topik)", () => {
  it("dalam cakupan tanpa chunk → LLM dipanggil dan boleh menjawab pengetahuan umum", async () => {
    const { generate, calls } = makeGenerator([
      reply({
        dasar: "umum",
        jawaban:
          "Secara umum, mengecas mobil listrik di rumah membutuhkan waktu beberapa jam tergantung daya charger. Untuk angka resmi VinFast, sebaiknya konfirmasi ke sales ya, Kak.",
      }),
    ]);
    const answer = await generateRagAnswer({
      question: "Apakah mobil listrik bisa dicas di rumah?",
      chunks: [],
      generate,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0][1].content).toContain("tidak ada potongan dokumen resmi");
    expect(answer.kategori).toBe("terjawab");
    expect(answer.jawaban).toContain("Secara umum");
    expect(answer.sumber).toEqual([]);
    expect(answer.modelVersion).toBe("deepseek-flash");
  });

  it("di luar topik tanpa chunk → tetap ditolak sopan", async () => {
    const { generate, calls } = makeGenerator([
      reply({ kategori: "ditolak", jawaban: "Di luar topik." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Bagaimana resep rendang padang yang enak?",
      chunks: [],
      generate,
    });
    expect(calls).toHaveLength(1);
    expect(answer.kategori).toBe("ditolak");
    expect(answer.jawaban).toBe(TEMPLATE_DITOLAK);
    expect(answer.sumber).toEqual([]);
  });

  it("tanpa chunk dan LLM menjawab tidak_tahu → template resmi", async () => {
    const { generate } = makeGenerator([
      reply({ kategori: "tidak_tahu", jawaban: "Saya tidak tahu." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Berapa harga VF 9?",
      chunks: [],
      generate,
    });
    expect(answer.kategori).toBe("tidak_tahu");
    expect(answer.jawaban).toBe(TEMPLATE_TIDAK_TAHU);
    expect(answer.sumber).toEqual([]);
  });

  it("pengetahuan umum yang menyitasi dokumen atau memuat rupiah → regenerate 1x → fallback", async () => {
    const { generate, calls } = makeGenerator([
      reply({ dasar: "umum", jawaban: "Secara umum harganya Rp 100.000.000 [S1]." }),
      reply({ dasar: "umum", jawaban: "Secara umum harganya Rp 100.000.000 [S1]." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Apakah mobil listrik bisa dicas di rumah?",
      chunks: [],
      generate,
    });
    expect(calls).toHaveLength(2);
    expect(answer.kategori).toBe("tidak_tahu");
    expect(answer.jawaban).toBe(TEMPLATE_TIDAK_TAHU);
  });

  it("pengetahuan umum dengan sitasi lalu diperbaiki → terjawab tanpa sumber", async () => {
    const { generate, calls } = makeGenerator([
      reply({ dasar: "umum", jawaban: "Secara umum bisa dicas di rumah [S1]." }),
      reply({ dasar: "umum", jawaban: "Secara umum mobil listrik bisa dicas di rumah, Kak." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Apakah mobil listrik bisa dicas di rumah?",
      chunks: [],
      generate,
    });
    expect(calls).toHaveLength(2);
    expect(answer.kategori).toBe("terjawab");
    expect(answer.jawaban).not.toContain("[S1]");
    expect(answer.sumber).toEqual([]);
    expect(answer.regenerated).toBe(true);
  });
});

describe("validateGeneralAnswer", () => {
  it("lolos tanpa sitasi dan tanpa nominal rupiah", () => {
    const res = validateGeneralAnswer(
      "Secara umum, baterai EV sebaiknya dijaga di kisaran 20–80% untuk kesehatan jangka panjang.",
    );
    expect(res.ok).toBe(true);
  });

  it("gagal bila mencantumkan sitasi dokumen", () => {
    const res = validateGeneralAnswer("Secara umum bisa [S1].");
    expect(res.ok).toBe(false);
  });

  it("gagal bila memuat nominal rupiah", () => {
    const res = validateGeneralAnswer("Secara umum harganya Rp 200.000.000.");
    expect(res.ok).toBe(false);
  });
});

describe("generateRagAnswer — validasi gagal → regenerate 1x → fallback", () => {
  it("tanpa sitasi lalu regenerate dengan umpan balik berhasil", async () => {
    const { generate, calls } = makeGenerator([
      reply({ jawaban: "Jarak tempuh VF 5 adalah 260 km." }),
      reply({ jawaban: "Jarak tempuh VF 5 adalah 260 km [S1]." }),
    ]);

    const answer = await generateRagAnswer({
      question: "Berapa jarak tempuh VF 5?",
      chunks: [CHUNK_1],
      generate,
    });

    expect(calls).toHaveLength(2);
    // regenerasi membawa jawaban sebelumnya + umpan balik validasi
    const secondCall = calls[1];
    expect(secondCall.some((m) => m.role === "assistant" && m.content.includes("260 km"))).toBe(true);
    const feedback = secondCall[secondCall.length - 1];
    expect(feedback.role).toBe("user");
    expect(feedback.content).toMatch(/validasi/i);
    expect(feedback.content).toMatch(/sitasi/i);

    expect(answer.kategori).toBe("terjawab");
    expect(answer.jawaban).toContain("[S1]");
    expect(answer.regenerated).toBe(true);
  });

  it("angka karangan → regenerate → masih karangan → template tidak_tahu", async () => {
    const { generate, calls } = makeGenerator([
      reply({ jawaban: "Harga VF 5 adalah Rp 150.000.000 [S1]." }),
      reply({ jawaban: "Harga VF 5 adalah Rp 150.000.000 [S1]." }),
    ]);

    const answer = await generateRagAnswer({
      question: "Berapa harga VF 5?",
      chunks: [CHUNK_1],
      generate,
    });

    expect(calls).toHaveLength(2);
    const feedback = calls[1][calls[1].length - 1];
    expect(feedback.content).toContain("rp150.000.000");
    expect(answer.kategori).toBe("tidak_tahu");
    expect(answer.jawaban).toBe(TEMPLATE_TIDAK_TAHU);
    expect(answer.sumber).toEqual([]);
    expect(answer.modelVersion).toBe("deepseek-flash");
  });

  it("sitasi di luar konteks → regenerate → masih salah → fallback", async () => {
    const { generate, calls } = makeGenerator([
      reply({ jawaban: "Jarak tempuh 260 km [S4]." }),
      reply({ jawaban: "Jarak tempuh 260 km [S4]." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Berapa jarak tempuh VF 5?",
      chunks: [CHUNK_1],
      generate,
    });
    expect(calls).toHaveLength(2);
    expect(answer.kategori).toBe("tidak_tahu");
    expect(answer.jawaban).toBe(TEMPLATE_TIDAK_TAHU);
  });

  it("angka hanya ada di chunk yang tidak disitasi → fallback", async () => {
    const { generate } = makeGenerator([
      reply({ jawaban: "Garansi baterai mencakup 260 km [S2]." }),
      reply({ jawaban: "Garansi baterai mencakup 260 km [S2]." }),
    ]);
    const answer = await generateRagAnswer({
      question: "Apa garansi baterai?",
      chunks: [CHUNK_1, CHUNK_2],
      generate,
    });
    expect(answer.kategori).toBe("tidak_tahu");
    expect(answer.sumber).toEqual([]);
  });
});

describe("generateRagAnswer — kegagalan layanan AI", () => {
  it("error saat panggilan pertama dilempar ke pemanggil (route → 502 ramah)", async () => {
    const { generate } = makeGenerator([new Error("DeepSeek timeout")]);
    await expect(
      generateRagAnswer({ question: "Berapa harga VF 5?", chunks: [CHUNK_1], generate }),
    ).rejects.toThrow("DeepSeek timeout");
  });

  it("error saat regenerate → fallback template tidak_tahu", async () => {
    const { generate, calls } = makeGenerator([
      reply({ jawaban: "Tanpa sitasi." }),
      new Error("DeepSeek API error (HTTP 503)"),
    ]);
    const answer = await generateRagAnswer({
      question: "Berapa harga VF 5?",
      chunks: [CHUNK_1],
      generate,
    });
    expect(calls).toHaveLength(2);
    expect(answer.kategori).toBe("tidak_tahu");
    expect(answer.jawaban).toBe(TEMPLATE_TIDAK_TAHU);
    expect(answer.regenerated).toBe(true);
  });
});
