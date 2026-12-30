import { NextResponse } from "next/server";
import { z } from "zod";
import { AI_DEFAULTS, getAiProvider } from "@/lib/ai/provider";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { isChatRateLimited, rateLimitSince, CHAT_RATE_LIMIT_PER_HOUR } from "@/lib/chat/limits";
import {
  generateRagAnswer,
  ragOutputSchema,
  type RagAnswer,
} from "@/lib/rag/answer";
import { retrieveChunks } from "@/lib/rag/retrieval";
import { detectSmallTalk, smalltalkReply } from "@/lib/rag/smalltalk";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const chatBodySchema = z.object({
  sessionId: z.string().uuid("Sesi chat tidak valid").optional().nullable(),
  message: z
    .string()
    .trim()
    .min(1, "Pesan tidak boleh kosong")
    .max(1000, "Pesan maksimal 1000 karakter"),
  consent: z.boolean().optional(),
});

type MessageRow = {
  id: string;
  role: "user" | "assistant";
  isi: string;
  sumber: unknown;
  kategori_jawaban: string | null;
  latency_ms: number | null;
  created_at: string;
};

function serializeMessage(row: MessageRow) {
  return {
    id: row.id,
    role: row.role,
    isi: row.isi,
    sumber: Array.isArray(row.sumber) ? row.sumber : [],
    kategori_jawaban: row.kategori_jawaban,
    latency_ms: row.latency_ms,
    created_at: row.created_at,
  };
}

/**
 * POST /api/chat — kirim pesan ke chatbot RAG (khusus pembeli, wajib login).
 * Body: { sessionId?: uuid, message: string, consent?: boolean }
 *
 * Alur: rate limit 20 pesan/jam → sesi → simpan pesan user → retrieval
 * leksikal dari documents/document_chunks → LLM (jawaban berbasis dokumen
 * bersitasi, pengetahuan umum dalam topik tanpa sitasi, atau tolak di luar
 * topik) → validasi sitasi & angka → simpan pesan assistant.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi. Isi .env terlebih dahulu." },
      { status: 503 },
    );
  }

  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json(
      { error: "Sesi Anda tidak valid. Silakan masuk kembali." },
      { status: 401 },
    );
  }
  if (current.profile.role !== "pembeli") {
    return NextResponse.json(
      { error: "Chatbot hanya dapat digunakan oleh akun calon pembeli." },
      { status: 403 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = chatBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
      { status: 400 },
    );
  }
  const { sessionId: requestedSessionId, message, consent } = parsed.data;
  const userId = current.userId;
  const supabase = await createClient();

  // 1. Rate limit sederhana: hitung pesan user dalam 1 jam terakhir.
  const { count, error: countError } = await supabase
    .from("chat_messages")
    .select("id, chat_sessions!inner(user_id)", { count: "exact", head: true })
    .eq("chat_sessions.user_id", userId)
    .eq("role", "user")
    .gte("created_at", rateLimitSince());

  if (countError) {
    console.error("[chat] gagal menghitung rate limit:", countError.message);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses permintaan. Coba lagi." },
      { status: 500 },
    );
  }
  if (isChatRateLimited(count ?? 0)) {
    return NextResponse.json(
      {
        error: `Batas ${CHAT_RATE_LIMIT_PER_HOUR} pesan per jam sudah tercapai. Silakan coba lagi nanti.`,
      },
      { status: 429 },
    );
  }

  // 2. Ambil / buat sesi chat.
  let sessionId: string;
  let sessionConsent: boolean;

  if (requestedSessionId) {
    const { data: session, error: sessionError } = await supabase
      .from("chat_sessions")
      .select("id, consent_followup")
      .eq("id", requestedSessionId)
      .eq("user_id", userId)
      .maybeSingle();

    if (sessionError) {
      console.error("[chat] gagal membaca sesi:", sessionError.message);
      return NextResponse.json({ error: "Gagal membuka sesi chat." }, { status: 500 });
    }
    if (!session) {
      return NextResponse.json({ error: "Sesi chat tidak ditemukan." }, { status: 404 });
    }

    sessionId = session.id as string;
    sessionConsent = Boolean(session.consent_followup);

    // Consent hanya boleh berubah false → true (tidak pernah dicabut diam-diam).
    if (!sessionConsent && consent === true) {
      const { error: consentError } = await supabase
        .from("chat_sessions")
        .update({ consent_followup: true, consented_at: new Date().toISOString() })
        .eq("id", sessionId)
        .eq("user_id", userId);
      if (!consentError) sessionConsent = true;
    }
  } else {
    const nowIso = new Date().toISOString();
    const { data: created, error: createError } = await supabase
      .from("chat_sessions")
      .insert({
        user_id: userId,
        judul: message.slice(0, 80),
        consent_followup: consent === true,
        consented_at: consent === true ? nowIso : null,
      })
      .select("id")
      .single();

    if (createError || !created) {
      console.error("[chat] gagal membuat sesi:", createError?.message);
      return NextResponse.json({ error: "Gagal membuat sesi chat." }, { status: 500 });
    }
    sessionId = created.id as string;
    sessionConsent = consent === true;
  }

  // 3. Simpan pesan pengguna.
  const { data: userRow, error: userMsgError } = await supabase
    .from("chat_messages")
    .insert({ session_id: sessionId, role: "user", isi: message })
    .select("id, role, isi, sumber, kategori_jawaban, latency_ms, created_at")
    .single();

  if (userMsgError || !userRow) {
    console.error("[chat] gagal menyimpan pesan user:", userMsgError?.message);
    return NextResponse.json({ error: "Gagal menyimpan pesan." }, { status: 500 });
  }

  // 4. Sapaan/obrolan ringan dijawab langsung dengan gaya sales (tanpa retrieval/LLM).
  let answer: RagAnswer;
  const smallTalk = detectSmallTalk(message);
  if (smallTalk) {
    answer = {
      kategori: "terjawab",
      jawaban: smalltalkReply(smallTalk, message),
      sumber: [],
      modelVersion: "template-sapaan-v1",
      tokenUsage: null,
      latencyMs: 0,
      regenerated: false,
    };
  } else {
  // 4b. Retrieval leksikal + jawaban LLM/validasi.
  try {
    const chunks = await retrieveChunks(supabase, message);
    const provider = getAiProvider();
    answer = await generateRagAnswer({
      question: message,
      chunks,
      generate: (messages) =>
        provider.chatJSON(messages, ragOutputSchema, {
          temperature: AI_DEFAULTS.temperature.chat,
          maxTokens: AI_DEFAULTS.maxTokens.chat,
          timeoutMs: AI_DEFAULTS.timeoutMs.chat,
        }),
    });
  } catch (err) {
    console.error("[chat] gagal menyusun jawaban:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        error:
          "Layanan AI sedang tidak dapat dihubungi. Silakan coba lagi beberapa saat lagi.",
        sessionId,
        userMessage: serializeMessage(userRow as MessageRow),
      },
      { status: 502 },
    );
  }
  }

  // 5. Simpan jawaban assistant (sumber = chunk yang disitasi / kosong bila menolak).
  const { data: assistantRow, error: assistantError } = await supabase
    .from("chat_messages")
    .insert({
      session_id: sessionId,
      role: "assistant",
      isi: answer.jawaban,
      sumber: answer.sumber,
      kategori_jawaban: answer.kategori,
      latency_ms: answer.latencyMs,
      token_usage: answer.tokenUsage,
    })
    .select("id, role, isi, sumber, kategori_jawaban, latency_ms, created_at")
    .single();

  if (assistantError || !assistantRow) {
    console.error("[chat] gagal menyimpan jawaban:", assistantError?.message);
    return NextResponse.json({ error: "Gagal menyimpan jawaban." }, { status: 500 });
  }

  // Perbarui aktivitas sesi (trigger updated_at mengisi waktunya).
  await supabase
    .from("chat_sessions")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("user_id", userId);

  return NextResponse.json({
    sessionId,
    consent: sessionConsent,
    userMessage: serializeMessage(userRow as MessageRow),
    assistantMessage: serializeMessage(assistantRow as MessageRow),
    modelVersion: answer.modelVersion,
    regenerated: answer.regenerated,
  });
}
