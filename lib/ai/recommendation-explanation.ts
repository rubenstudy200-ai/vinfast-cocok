import { z } from "zod";
import type { AiMessage, AiTokenUsage } from "./provider";
import {
  BEBAN_KONTINU_PERSEN,
  FAKTOR_DAYA,
} from "../scoring/constants";
import {
  buildFallbackReason,
  round2,
  type RecommendationInput,
  type ScoredModel,
  type SumberAlasan,
} from "../scoring/recommend";

/**
 * Penjelasan rekomendasi oleh LLM (PRD 5.3 & 5.1).
 *
 * - Skor & urutan dihitung aturan (lib/scoring) SEBELUM fungsi ini dipanggil.
 * - LLM hanya menjelaskan; input dibatasi pada profil + 3 model teratas +
 *   skor tiap faktor + flag + spesifikasi terkait.
 * - Timeout 8 dtk, temperature 0.2, max_tokens 800, thinking disabled (provider).
 * - Gagal/timeout/output tidak lengkap → alasan template untuk semua model
 *   dengan `sumber_alasan = "template"`.
 */

export const recommendationExplanationSchema = z.object({
  alasan: z
    .array(
      z.object({
        model_id: z.string().trim().min(1),
        alasan: z.string().trim().min(1).max(900),
      }),
    )
    .min(1)
    .max(3),
});

export type RecommendationExplanationOutput = z.infer<typeof recommendationExplanationSchema>;

export type ExplanationGenerationResult = {
  data: RecommendationExplanationOutput;
  model: string;
  tokenUsage: AiTokenUsage | null;
};

export type ExplanationGenerator = (messages: AiMessage[]) => Promise<ExplanationGenerationResult>;

export type ExplanationResult = {
  /** Alasan per model_id. */
  alasan: Record<string, string>;
  sumber: SumberAlasan;
  modelVersion: string | null;
  tokenUsage: AiTokenUsage | null;
};

function buildModelFacts(item: ScoredModel) {
  const { model, perhitungan } = item;
  return {
    model_id: model.id,
    nama: model.nama,
    varian: model.varian,
    harga_otr: model.harga_otr,
    jarak_tempuh_km: model.jarak_tempuh_km,
    standar_jarak: model.standar_jarak ?? "NEDC",
    kursi: model.kursi,
    baterai_kwh: model.baterai_kwh,
    daya_ac_kw: model.daya_ac_kw,
    skor: {
      total: item.skor_total,
      budget: item.skor_budget,
      jarak: item.skor_jarak,
      penumpang: item.skor_penumpang,
      daya: item.skor_daya,
    },
    flags: item.flags,
    perhitungan: {
      daya_rumah_usable_kw: round2(perhitungan.usable_kw),
      efisiensi_km_per_kwh:
        perhitungan.efisiensi_km_per_kwh === null
          ? null
          : round2(perhitungan.efisiensi_km_per_kwh),
      daya_efektif_kw:
        perhitungan.daya_efektif_kw === null ? null : round2(perhitungan.daya_efektif_kw),
      estimasi_jam_isi:
        perhitungan.jam_isi === null ? null : round2(perhitungan.jam_isi),
    },
  };
}

export function buildExplanationSystemPrompt(): string {
  return [
    "Kamu adalah asisten penjelas rekomendasi mobil listrik VinFast di aplikasi VinFast Cocok.",
    "Skor dan urutan model sudah dihitung oleh aturan server; tugasmu HANYA menjelaskan hasil itu kepada calon pembeli.",
    "Aturan wajib:",
    "1. Jelaskan setiap model dalam bahasa Indonesia yang mudah dipahami, maksimal 3 kalimat per model. Tulis sebagai maksimal 3 poin kuat, satu poin per baris diawali tanda '-', masing-masing singkat (idealnya ≤ 12 kata), langsung ke inti, jangan bertele-tele.",
    "2. HANYA gunakan angka dan fakta yang ada di data JSON yang diberikan. Jangan menambah harga, promo, garansi, spesifikasi, atau angka lain dari luar data.",
    "3. Jangan mengubah, menghitung ulang, atau membantah skor yang diberikan.",
    "4. Bila model memiliki flags kekurangan (mis. data belum tersedia, kursi kurang, kapasitas tidak cukup, perlu pengisian lebih dari sekali sehari), sebutkan kekurangan itu dengan jelas.",
    "5. Sebutkan faktor pembeda utama yang membuat model cocok atau kurang cocok untuk profil pembeli.",
    "Balas HANYA dengan satu objek JSON valid tanpa teks lain, dengan bentuk:",
    '{"alasan": [{"model_id": "<model_id dari data>", "alasan": "<maks 3 kalimat>"}]}',
  ].join("\n");
}

export function buildExplanationMessages(
  input: RecommendationInput,
  items: ScoredModel[],
): AiMessage[] {
  const payload = {
    profil: {
      budget: input.budget,
      jarak_harian_km: input.jarak_harian_km,
      penumpang: input.penumpang,
      daya_rumah_va: input.daya_rumah_va,
      asumsi: {
        faktor_daya: FAKTOR_DAYA,
        beban_kontinu_persen: BEBAN_KONTINU_PERSEN,
      },
    },
    model: items.map((item) => buildModelFacts(item)),
  };

  return [
    { role: "system", content: buildExplanationSystemPrompt() },
    {
      role: "user",
      content: `Data profil dan model (hanya gunakan data ini):\n${JSON.stringify(payload, null, 2)}`,
    },
  ];
}

export function buildTemplateReasons(
  input: RecommendationInput,
  items: ScoredModel[],
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const item of items) {
    map[item.model.id] = buildFallbackReason(item, input);
  }
  return map;
}

/**
 * Minta penjelasan LLM untuk model yang sudah diberi skor. Tidak pernah
 * melempar error: kegagalan apa pun → seluruh alasan memakai template.
 */
export async function explainRecommendations(params: {
  input: RecommendationInput;
  items: ScoredModel[];
  generate: ExplanationGenerator;
}): Promise<ExplanationResult> {
  const { input, items, generate } = params;
  const templateReasons = buildTemplateReasons(input, items);

  if (items.length === 0) {
    return { alasan: {}, sumber: "template", modelVersion: null, tokenUsage: null };
  }

  try {
    const messages = buildExplanationMessages(input, items);
    const result = await generate(messages);
    const byId = new Map<string, string>();
    for (const entry of result.data.alasan) {
      if (!byId.has(entry.model_id)) byId.set(entry.model_id, entry.alasan);
    }

    // Wajib ada alasan untuk SETIAP model yang direkomendasikan; jika tidak, fallback.
    const complete = items.every((item) => {
      const alasan = byId.get(item.model.id);
      return typeof alasan === "string" && alasan.trim().length > 0;
    });
    if (!complete) {
      return {
        alasan: templateReasons,
        sumber: "template",
        modelVersion: null,
        tokenUsage: result.tokenUsage ?? null,
      };
    }

    const alasan: Record<string, string> = {};
    for (const item of items) {
      alasan[item.model.id] = byId.get(item.model.id)!.trim();
    }
    return {
      alasan,
      sumber: "llm",
      modelVersion: result.model ?? null,
      tokenUsage: result.tokenUsage ?? null,
    };
  } catch {
    return {
      alasan: templateReasons,
      sumber: "template",
      modelVersion: null,
      tokenUsage: null,
    };
  }
}

/** Gabungkan hasil skor aturan + penjelasan menjadi item respons API. */
export function mergeReasons(
  items: ScoredModel[],
  explanation: ExplanationResult,
): Array<
  ScoredModel & { rank: number; alasan: string; sumber_alasan: SumberAlasan }
> {
  return items.map((item, index) => ({
    ...item,
    rank: index + 1,
    alasan: explanation.alasan[item.model.id] ?? "",
    sumber_alasan: explanation.sumber,
  }));
}
