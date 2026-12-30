import { z } from "zod";
import type { AiMessage, AiTokenUsage } from "../ai/provider";
import { RAG_TOP_K } from "./constants";
import {
  checkCitations,
  checkNumbers,
  extractCitationNumbers,
  extractGroundedNumbers,
} from "./validation";

/** Template resmi PRD 5.2 — dipakai persis saat tidak ada dasar di dokumen. */
export const TEMPLATE_TIDAK_TAHU =
  "Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive.";

/** Jawaban sopan untuk pertanyaan di luar topik VinFast/EV. */
export const TEMPLATE_DITOLAK =
  "Maaf, pertanyaan tersebut di luar topik yang dapat saya bantu. Saya hanya dapat menjawab seputar mobil listrik VinFast, seperti harga, jarak tempuh, charging, dan garansi. Silakan ajukan pertanyaan tentang topik tersebut.";

export const AI_DISCLAIMER =
  "Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian.";

export type KategoriJawaban = "terjawab" | "tidak_tahu" | "ditolak";

/** Satu chunk hasil retrieval leksikal. */
export type RetrievedChunk = {
  chunkId: string;
  documentId: string;
  judul: string;
  urlSumber: string;
  kategori: string;
  tanggalAmbil: string;
  urutan: number;
  isi: string;
  tsRank: number;
  trgmSimilarity: number;
  skor: number;
};

/** Sumber yang disimpan di chat_messages.sumber & ditampilkan di UI. */
export type ChatSource = {
  id: string;
  label: string;
  judul: string;
  url_sumber: string;
  kategori: string;
  tanggal_ambil: string;
  urutan: number;
};

export type RagAnswer = {
  kategori: KategoriJawaban;
  jawaban: string;
  sumber: ChatSource[];
  modelVersion: string | null;
  tokenUsage: AiTokenUsage | null;
  latencyMs: number;
  regenerated: boolean;
};

export const ragOutputSchema = z.object({
  kategori: z.enum(["terjawab", "tidak_tahu", "ditolak"]),
  /** "dokumen" = bersitasi chunk; "umum" = pengetahuan umum tanpa sitasi. */
  dasar: z.enum(["dokumen", "umum"]).optional(),
  jawaban: z.string().trim().min(1).max(4000),
});

export type RagLlmOutput = z.infer<typeof ragOutputSchema>;

export type RagGenerationResult = {
  data: RagLlmOutput;
  model: string;
  tokenUsage: AiTokenUsage | null;
};

export type RagGenerator = (messages: AiMessage[]) => Promise<RagGenerationResult>;

/** Format chunk menjadi konteks berlabel [S1]…[S5]. */
export function formatContext(chunks: RetrievedChunk[]): string {
  return chunks
    .slice(0, RAG_TOP_K)
    .map(
      (c, i) =>
        `[S${i + 1}] Judul: ${c.judul}\nURL: ${c.urlSumber}\nTanggal ambil: ${c.tanggalAmbil}\nKategori: ${c.kategori}\nIsi:\n${c.isi}`,
    )
    .join("\n\n---\n\n");
}

export function buildRagSystemPrompt(): string {
  return [
    "Kamu adalah konsultan sales mobil listrik VinFast di Indonesia untuk aplikasi VinFast Cocok.",
    "Gaya bicara: ramah, santai, dan profesional seperti sales showroom yang membantu — sapa pengguna dengan 'Kak', gunakan bahasa sehari-hari yang sopan, langsung ke inti, tidak kaku/robotik, dan bila relevan akhiri dengan tawaran bantuan singkat (mis. cek model lain atau jadwalkan test drive). Tetap jujur dan jangan memaksa.",
    "Patuhi aturan berikut tanpa pengecualian:",
    "1. Utamakan potongan dokumen berlabel [S1]–[S5] sebagai sumber resmi VinFast. Topik yang dilayani luas: perusahaan VinFast, seluruh model dan varian, harga, spesifikasi, perbandingan model, pengisian daya (rumah/DC), baterai, garansi, promo, buyback, perawatan, fitur keselamatan, serta pengetahuan umum mobil listrik/EV (istilah NEDC, cara kerja baterai, tips charging, perawatan, biaya operasional, dll.).",
    "2. Jika pertanyaan masih dalam cakupan VinFast/mobil listrik/EV tetapi jawabannya tidak tersedia di potongan dokumen, JANGAN langsung menolak atau menjawab tidak tahu. Susun jawaban yang membantu memakai pengetahuan umum yang akurat dan relevan, tandai dengan \"dasar\": \"umum\", sebutkan bahwa itu pengetahuan umum (bukan angka resmi VinFast), dan sarankan konfirmasi ke sales untuk angka/ketentuan resmi.",
    "3. Jika menjawab berdasarkan potongan dokumen, cantumkan sitasi [S1] (atau [S2], dst.) di akhir kalimat/klaim yang relevan dan isi \"dasar\": \"dokumen\". Jawaban ber-\"dasar\": \"umum\" TIDAK boleh mencantumkan sitasi [S1]–[S5].",
    `4. Gunakan kategori "tidak_tahu" dan isi jawaban PERSIS dengan template: "${TEMPLATE_TIDAK_TAHU}" hanya bila pertanyaan dalam cakupan tetapi benar-benar tidak bisa dijawab dengan aman (mis. menanyakan harga/promo/cicilan/syarat garansi spesifik VinFast yang tidak ada di dokumen sehingga menjawabnya berarti mengarang).`,
    "5. PENTING: Jika pertanyaan berisi beberapa hal dan minimal satu tersedia di konteks, WAJIB jawab bagian yang tersedia dengan sitasi [S1] dst. (atau lengkapi bagian umum dengan \"dasar\": \"umum\"), lalu sebutkan bagian yang belum tersedia di dokumen.",
    "6. Jangan pernah menyebut harga, promo, atau syarat garansi VinFast yang tidak tertulis persis di konteks. Jangan membuat angka resmi VinFast baru di luar konteks. Jawaban \"umum\" juga tidak boleh memuat nominal rupiah.",
    "7. Untuk pertanyaan perbandingan atau 'apa bedanya' antar model VinFast, rangkum perbedaan dan persamaan fakta dari konteks untuk SETIAP model yang disebut (mis. harga, kursi, baterai, jarak tempuh, tenaga, charging, garansi).",
    "8. Jawab dalam bahasa Indonesia, ringkas dan langsung (maksimal 180 kata), tanpa mengarang spesifikasi.",
    `9. Jika pertanyaan di luar topik VinFast/mobil listrik/EV (mis. politik, hiburan, resep, kesehatan, teknologi non-EV, atau merek lain), WAJIB gunakan kategori "ditolak" dan jawab sopan lalu arahkan kembali ke topik VinFast, contoh: "${TEMPLATE_DITOLAK}". Pertanyaan yang membandingkan VinFast dengan merek lain (mis. "lebih bagus mana VF 6 dan Tesla") juga WAJIB ditolak, bukan dijawab sebagian. Jangan pernah menjawab pertanyaan di luar topik meskipun dokumen konteks tersedia.`,
    "Balas HANYA dengan satu objek JSON valid tanpa teks lain, dengan bentuk:",
    '{"kategori": "terjawab" | "tidak_tahu" | "ditolak", "dasar": "dokumen" | "umum", "jawaban": "..."}',
  ].join("\n");
}

export function buildRagMessages(question: string, context: string): AiMessage[] {
  const ctx =
    context.trim() ||
    "(tidak ada potongan dokumen resmi yang relevan untuk pertanyaan ini)";
  return [
    { role: "system", content: buildRagSystemPrompt() },
    {
      role: "user",
      content: `Potongan dokumen:\n\n${ctx}\n\nPertanyaan pengguna:\n${question}`,
    },
  ];
}

function toSource(chunk: RetrievedChunk, index: number): ChatSource {
  return {
    id: chunk.chunkId,
    label: `S${index + 1}`,
    judul: chunk.judul,
    url_sumber: chunk.urlSumber,
    kategori: chunk.kategori,
    tanggal_ambil: chunk.tanggalAmbil,
    urutan: chunk.urutan,
  };
}

type AnswerValidation =
  | { ok: true; cited: number[] }
  | { ok: false; reason: string; cited: number[] };

/** Validasi sitasi + angka terhadap chunk konteks. */
export function validateRagAnswer(answer: string, chunks: RetrievedChunk[]): AnswerValidation {
  const citations = checkCitations(answer, chunks.length);
  if (!citations.ok) {
    return { ok: false, reason: citations.reason ?? "sitasi tidak valid", cited: citations.cited };
  }
  const citedTexts = citations.cited
    .map((n) => chunks[n - 1])
    .filter((c): c is RetrievedChunk => Boolean(c))
    .map((c) => c.isi);
  const numbers = checkNumbers(answer, citedTexts);
  if (!numbers.ok) {
    return {
      ok: false,
      reason: `angka tidak ditemukan di chunk yang disitasi: ${numbers.missing.join(", ")}`,
      cited: citations.cited,
    };
  }
  return { ok: true, cited: citations.cited };
}

/**
 * Validasi jawaban pengetahuan umum (dasar "umum"):
 * - tidak boleh mencantumkan sitasi [S1]…[S5] (bukan berasal dari chunk);
 * - tidak boleh memuat nominal rupiah (harga tidak boleh dikarang).
 */
export function validateGeneralAnswer(answer: string): AnswerValidation {
  const citations = extractCitationNumbers(answer);
  if (citations.length > 0) {
    return {
      ok: false,
      reason: "jawaban pengetahuan umum tidak boleh mencantumkan sitasi [S1]…[S5]",
      cited: [],
    };
  }
  const rupiah = extractGroundedNumbers(answer).filter((n) => n.startsWith("rp"));
  if (rupiah.length > 0) {
    return {
      ok: false,
      reason: `nominal rupiah tidak boleh dikarang pada jawaban umum: ${rupiah.join(", ")}`,
      cited: [],
    };
  }
  return { ok: true, cited: [] };
}

/**
 * Pipeline jawaban RAG:
 * - LLM selalu dipanggil (meski retrieval kosong) agar bisa membedakan
 *   pertanyaan di luar topik (`ditolak`) dan pertanyaan dalam cakupan yang
 *   dijawab dengan pengetahuan umum (`terjawab`, dasar "umum", tanpa sitasi);
 * - jawaban berbasis dokumen (`dasar: "dokumen"`, default) wajib lolos validasi
 *   sitasi & angka; jawaban umum wajib tanpa sitasi & tanpa nominal rupiah;
 * - validasi gagal → regenerate 1x; masih gagal → template `tidak_tahu`.
 *
 * `generate` diinjeksi agar pipeline bisa diuji tanpa memanggil DeepSeek.
 */
export async function generateRagAnswer(params: {
  question: string;
  chunks: RetrievedChunk[];
  generate: RagGenerator;
  now?: () => number;
}): Promise<RagAnswer> {
  const { question, generate } = params;
  const chunks = params.chunks.slice(0, RAG_TOP_K);
  const now = params.now ?? Date.now;
  const startedAt = now();

  let modelVersion: string | null = null;
  let tokenUsage: AiTokenUsage | null = null;

  const finish = (
    kategori: KategoriJawaban,
    jawaban: string,
    sumber: ChatSource[],
    regenerated = false,
  ): RagAnswer => ({
    kategori,
    jawaban,
    sumber,
    modelVersion,
    tokenUsage,
    latencyMs: Math.max(0, now() - startedAt),
    regenerated,
  });

  const baseMessages = buildRagMessages(
    question,
    chunks.length > 0 ? formatContext(chunks) : "",
  );

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let result: RagGenerationResult;
    try {
      result = await generate(baseMessages);
    } catch (err) {
      // Percobaan pertama gagal (jaringan/timeout/API) → biarkan route handler
      // mengembalikan pesan error ramah + opsi coba lagi.
      if (attempt === 0) throw err;
      // Regenerate gagal → template tidak_tahu.
      return finish("tidak_tahu", TEMPLATE_TIDAK_TAHU, [], true);
    }

    modelVersion = result.model;
    tokenUsage = result.tokenUsage;
    const { kategori, jawaban, dasar } = result.data;

    if (kategori === "tidak_tahu") {
      return finish("tidak_tahu", TEMPLATE_TIDAK_TAHU, []);
    }
    if (kategori === "ditolak") {
      return finish("ditolak", TEMPLATE_DITOLAK, []);
    }

    // Jawaban pengetahuan umum (tanpa dokumen): tidak boleh ada sitasi/rupiah.
    if (dasar === "umum") {
      const validation = validateGeneralAnswer(jawaban);
      if (validation.ok) {
        return finish("terjawab", jawaban, [], attempt > 0);
      }

      if (attempt === 0) {
        const feedback: AiMessage = {
          role: "user",
          content: [
            `Jawaban sebelumnya (${JSON.stringify(result.data)}) tidak lolos validasi server: ${validation.reason}.`,
            "Tulis ulang jawaban pengetahuan umum tanpa sitasi [S1]–[S5] dan tanpa nominal rupiah, tetap ringkas dan jujur bahwa itu pengetahuan umum.",
            'Tetap balas HANYA dengan JSON {"kategori": ..., "dasar": ..., "jawaban": ...}.',
          ].join(" "),
        };
        baseMessages.push(
          { role: "assistant", content: JSON.stringify(result.data) },
          feedback,
        );
        continue;
      }
      return finish("tidak_tahu", TEMPLATE_TIDAK_TAHU, [], true);
    }

    // Jawaban berbasis dokumen (default): wajib ada chunk + sitasi valid.
    if (chunks.length === 0) {
      if (attempt === 0) {
        const feedback: AiMessage = {
          role: "user",
          content: [
            `Jawaban sebelumnya (${JSON.stringify(result.data)}) tidak lolos validasi server: tidak ada potongan dokumen resmi untuk disitasi.`,
            'Jika pertanyaan dalam cakupan VinFast/mobil listrik/EV, jawab dengan pengetahuan umum memakai "dasar": "umum" tanpa sitasi dan tanpa nominal rupiah. Jika di luar topik, gunakan "kategori": "ditolak". Jika benar-benar tidak bisa dijawab tanpa mengarang, gunakan "kategori": "tidak_tahu" dengan template resmi.',
            'Tetap balas HANYA dengan JSON {"kategori": ..., "dasar": ..., "jawaban": ...}.',
          ].join(" "),
        };
        baseMessages.push(
          { role: "assistant", content: JSON.stringify(result.data) },
          feedback,
        );
        continue;
      }
      return finish("tidak_tahu", TEMPLATE_TIDAK_TAHU, [], true);
    }

    const validation = validateRagAnswer(jawaban, chunks);
    if (validation.ok) {
      const sumber = validation.cited
        .map((n) => {
          const chunk = chunks[n - 1];
          return chunk ? toSource(chunk, n - 1) : null;
        })
        .filter((s): s is ChatSource => s !== null);
      if (sumber.length === 0) {
        return finish("tidak_tahu", TEMPLATE_TIDAK_TAHU, [], attempt > 0);
      }
      return finish("terjawab", jawaban, sumber, attempt > 0);
    }

    // Validasi gagal → regenerate 1x dengan umpan balik kesalahan.
    if (attempt === 0) {
      const feedback: AiMessage = {
        role: "user",
        content: [
          `Jawaban sebelumnya (${JSON.stringify(result.data)}) tidak lolos validasi server: ${validation.reason}.`,
          "Tulis ulang jawaban yang benar: pakai fakta & angka yang tertulis persis di konteks dengan sitasi [S1]…[S5] yang benar-benar mendukung setiap klaim; atau, bila jawabannya pengetahuan umum dalam cakupan mobil listrik/EV, gunakan \"dasar\": \"umum\" tanpa sitasi dan tanpa nominal rupiah.",
          'Tetap balas HANYA dengan JSON {"kategori": ..., "dasar": ..., "jawaban": ...}. Jika pertanyaan di luar topik, gunakan "kategori": "ditolak".',
        ].join(" "),
      };
      baseMessages.push(
        { role: "assistant", content: JSON.stringify(result.data) },
        feedback,
      );
    } else {
      return finish("tidak_tahu", TEMPLATE_TIDAK_TAHU, [], true);
    }
  }

  return finish("tidak_tahu", TEMPLATE_TIDAK_TAHU, [], true);
}
