import { NextResponse, after } from "next/server";
import { AI_DEFAULTS, getAiProvider } from "@/lib/ai/provider";
import {
  explainRecommendations,
  mergeReasons,
  recommendationExplanationSchema,
} from "@/lib/ai/recommendation-explanation";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { recordEvent } from "@/lib/events";
import {
  recommendModels,
  type CarModelForScoring,
  type RecommendationResponse,
} from "@/lib/scoring/recommend";
import { recommendationInputSchema } from "@/lib/scoring/schema";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 30;

const MODEL_COLUMNS = [
  "id",
  "slug",
  "nama",
  "varian",
  "harga_otr",
  "harga_tanpa_baterai",
  "kursi",
  "jarak_tempuh_km",
  "standar_jarak",
  "baterai_kwh",
  "daya_ac_kw",
  "daya_dc_kw",
  "gambar_url",
  "deskripsi",
  "sumber_url",
  "diambil_pada",
  "aktif",
].join(", ");

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeModel(row: Record<string, unknown>): CarModelForScoring {
  return {
    id: String(row.id),
    slug: String(row.slug),
    nama: String(row.nama),
    varian: (row.varian as string | null) ?? null,
    harga_otr: toNumberOrNull(row.harga_otr),
    harga_tanpa_baterai: toNumberOrNull(row.harga_tanpa_baterai),
    kursi: toNumberOrNull(row.kursi),
    jarak_tempuh_km: toNumberOrNull(row.jarak_tempuh_km),
    standar_jarak: (row.standar_jarak as string | null) ?? "NEDC",
    baterai_kwh: toNumberOrNull(row.baterai_kwh),
    daya_ac_kw: toNumberOrNull(row.daya_ac_kw),
    daya_dc_kw: toNumberOrNull(row.daya_dc_kw),
    gambar_url: (row.gambar_url as string | null) ?? null,
    deskripsi: (row.deskripsi as string | null) ?? null,
    sumber_url: (row.sumber_url as string | null) ?? null,
    diambil_pada: row.diambil_pada ? String(row.diambil_pada) : null,
    aktif: Boolean(row.aktif),
  };
}

/**
 * POST /api/recommendations — hitung rekomendasi model (khusus pembeli).
 * Body: { budget, jarak_harian_km, penumpang, daya_rumah_va }
 *
 * Skor dihitung aturan (lib/scoring) lebih dulu, baru LLM dipanggil untuk
 * menjelaskan maksimal 3 model teratas (timeout 8 dtk, fallback template).
 * Hasil disimpan ke recommendations + recommendation_items.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi. Isi .env terlebih dahulu." },
      { status: 503 },
    );
  }

  // Tamu (belum login) boleh memakai rekomendasi; hasil hanya disimpan bila
  // pengguna login sebagai calon pembeli.
  const current = await getCurrentUser();
  if (current && current.profile.role !== "pembeli") {
    return NextResponse.json(
      { error: "Rekomendasi hanya dapat digunakan oleh akun calon pembeli." },
      { status: 403 },
    );
  }
  const pembeli = current?.profile.role === "pembeli" ? current : null;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = recommendationInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const supabase = await createClient();

  const { data: modelRows, error: modelError } = await supabase
    .from("car_models")
    .select(MODEL_COLUMNS)
    .eq("aktif", true);
  if (modelError) {
    console.error("[rekomendasi] gagal membaca car_models:", modelError.message);
    return NextResponse.json(
      { error: "Gagal memuat data model. Coba lagi beberapa saat lagi." },
      { status: 500 },
    );
  }

  const models = ((modelRows ?? []) as unknown as Record<string, unknown>[]).map(normalizeModel);

  // 1. Skor aturan — instan, tanpa LLM.
  const scoring = recommendModels(models, input);

  // 2. Penjelasan LLM hanya bila ada model (tidak_ada_model tidak memanggil LLM).
  let items: RecommendationResponse["items"] = [];
  let modelVersion: string | null = null;
  if (scoring.status === "ok" && scoring.items.length > 0) {
    const provider = getAiProvider();
    const explanation = await explainRecommendations({
      input,
      items: scoring.items,
      generate: (messages) =>
        provider.chatJSON(messages, recommendationExplanationSchema, {
          temperature: AI_DEFAULTS.temperature.explanation,
          maxTokens: AI_DEFAULTS.maxTokens.explanation,
          timeoutMs: AI_DEFAULTS.timeoutMs.explanation,
        }),
    });
    items = mergeReasons(scoring.items, explanation);
    modelVersion = explanation.sumber === "llm" ? explanation.modelVersion : null;
  }

  // 3. Simpan hasil (best-effort: bila gagal, hasil tetap ditampilkan + peringatan).
  let recommendationId: string | null = null;
  let saved = false;
  let warning: string | undefined;

  const { data: header, error: headerError } = pembeli
    ? await supabase
        .from("recommendations")
        .insert({
          user_id: pembeli.userId,
          budget: input.budget,
          jarak_harian_km: input.jarak_harian_km,
          penumpang: input.penumpang,
          daya_rumah_va: input.daya_rumah_va,
          status: scoring.status,
        })
        .select("id")
        .single()
    : { data: null, error: null };

  if (!pembeli) {
    // Tamu: hasil dihitung & ditampilkan tanpa disimpan ke database.
  } else if (headerError || !header) {
    console.error("[rekomendasi] gagal menyimpan header:", headerError?.message);
    warning = "Hasil rekomendasi tidak tersimpan karena kendala server.";
  } else {
    recommendationId = header.id as string;
    saved = true;

    if (items.length > 0) {
      const itemRows = items.map((item) => ({
        recommendation_id: recommendationId,
        model_id: item.model.id,
        rank: item.rank,
        skor_total: item.skor_total,
        skor_budget: item.skor_budget,
        skor_jarak: item.skor_jarak,
        skor_penumpang: item.skor_penumpang,
        skor_daya: item.skor_daya,
        flags: item.flags,
        alasan: item.alasan,
        sumber_alasan: item.sumber_alasan,
      }));
      const { error: itemsError } = await supabase.from("recommendation_items").insert(itemRows);
      if (itemsError) {
        console.error("[rekomendasi] gagal menyimpan item:", itemsError.message);
        saved = false;
        warning = "Skor sudah dihitung, tetapi sebagian hasil tidak tersimpan karena kendala server.";
      }
    }
  }

  const response: RecommendationResponse = {
    id: recommendationId,
    saved,
    status: scoring.status,
    input,
    items,
    pesan: scoring.pesan,
    harga_termurah: scoring.harga_termurah,
    model_version: modelVersion,
    ...(warning ? { warning } : {}),
  };

  // Event funnel KPI (best-effort, async setelah respons).
  after(async () => {
    await recordEvent({
      name: "recommendation_completed",
      userId: pembeli?.userId ?? null,
      props: {
        recommendation_id: recommendationId,
        status: scoring.status,
      },
    });
  });

  return NextResponse.json(response, { status: 200 });
}
