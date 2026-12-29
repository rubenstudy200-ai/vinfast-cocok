import { createAdminClient } from "@/lib/supabase/admin";
import {
  AI_DEFAULTS,
  getAiProvider,
} from "./provider";
import {
  jalankanKlasifikasiProspek,
  klasifikasiLlmSchema,
  type ChatRingkasMessage,
  type KlasifikasiResult,
  type ProspekContext,
} from "./classification-core";
import { hitungTingkatMinat, type TingkatMinat } from "@/lib/prospects/rules";

/**
 * Klasifikasi prospek (PRD 5.4).
 *
 * Pemicu: booking dibuat atau permintaan "Minta dihubungi sales" dibuat
 * (dijalankan async setelah respons lewat `after()` di route handler).
 * - LLM (DeepSeek JSON mode, temperature 0.05, max_tokens 300, timeout 10 dtk)
 *   HANYA mengeluarkan kategori_utama, kategori_lain, alasan, confidence.
 * - `tingkat_minat` selalu dihitung aturan kode (lib/prospects/rules).
 * - Gagal 1× → retry 1× → fallback status `gagal` + `fallback-rule-v1`.
 * - Hasil di-upsert ke `concerns` (1 baris per pengguna).
 */

type AdminClient = ReturnType<typeof createAdminClient>;

function namaLengkap(nama: string, varian: string | null): string {
  return varian ? `${nama} ${varian}` : nama;
}

async function muatPetaModel(
  admin: AdminClient,
  ids: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data, error } = await admin.from("car_models").select("id, nama, varian").in("id", ids);
  if (error) throw new Error(`gagal membaca car_models: ${error.message}`);
  for (const row of (data ?? []) as Array<{ id: string; nama: string; varian: string | null }>) {
    map.set(row.id, namaLengkap(row.nama, row.varian));
  }
  return map;
}

async function muatPetaDealer(
  admin: AdminClient,
  ids: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data, error } = await admin.from("dealers").select("id, nama").in("id", ids);
  if (error) throw new Error(`gagal membaca dealers: ${error.message}`);
  for (const row of (data ?? []) as Array<{ id: string; nama: string }>) {
    map.set(row.id, row.nama);
  }
  return map;
}

/** Muat seluruh data aktivitas prospek yang boleh dipakai untuk klasifikasi. */
export async function muatKonteksProspek(
  admin: AdminClient,
  userId: string,
): Promise<ProspekContext> {
  const [sessionsRes, recRes, bookingsRes, requestsRes] = await Promise.all([
    admin
      .from("chat_sessions")
      .select("id")
      .eq("user_id", userId)
      .eq("consent_followup", true)
      .order("updated_at", { ascending: false })
      .limit(20),
    admin
      .from("recommendations")
      .select("id, budget, jarak_harian_km, penumpang, daya_rumah_va, status")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    admin
      .from("bookings")
      .select("status, tanggal, slot, dealer_id, model_id")
      .eq("user_id", userId)
      .eq("consent_followup", true)
      .order("created_at", { ascending: false }),
    admin
      .from("sales_requests")
      .select("dealer_id, status, created_at")
      .eq("user_id", userId)
      .eq("consent_followup", true)
      .order("created_at", { ascending: false }),
  ]);

  if (sessionsRes.error) throw new Error(`gagal membaca chat_sessions: ${sessionsRes.error.message}`);
  if (recRes.error) throw new Error(`gagal membaca recommendations: ${recRes.error.message}`);
  if (bookingsRes.error) throw new Error(`gagal membaca bookings: ${bookingsRes.error.message}`);
  if (requestsRes.error) throw new Error(`gagal membaca sales_requests: ${requestsRes.error.message}`);

  // 1. Ringkasan chat HANYA dari sesi ber-consent (maks 20 pesan terakhir).
  const sessionIds = ((sessionsRes.data ?? []) as Array<{ id: string }>).map((s) => s.id);
  let chatMessages: ChatRingkasMessage[] = [];
  if (sessionIds.length > 0) {
    const { data: msgRows, error: msgError } = await admin
      .from("chat_messages")
      .select("role, isi, created_at")
      .in("session_id", sessionIds)
      .order("created_at", { ascending: false })
      .limit(20);
    if (msgError) throw new Error(`gagal membaca chat_messages: ${msgError.message}`);
    chatMessages = ((msgRows ?? []) as Array<{ role: string; isi: string }>)
      .slice()
      .reverse()
      .map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        isi: String(m.isi ?? ""),
      }));
  }

  // 2. Rekomendasi terakhir + model yang direkomendasikan.
  const bookings = (bookingsRes.data ?? []) as Array<{
    status: string;
    tanggal: string;
    slot: string;
    dealer_id: string;
    model_id: string;
  }>;
  const requests = (requestsRes.data ?? []) as Array<{
    dealer_id: string;
    status: string;
    created_at: string;
  }>;

  const dealerIds = [
    ...new Set([
      ...bookings.map((b) => b.dealer_id),
      ...requests.map((r) => r.dealer_id),
    ]),
  ];
  const modelIds = [...new Set(bookings.map((b) => b.model_id))];

  const rec = recRes.data as {
    id: string;
    budget: number | string;
    jarak_harian_km: number;
    penumpang: number;
    daya_rumah_va: number;
    status: string;
  } | null;

  let recItems: Array<{ rank: number; skor_total: number; model_id: string }> = [];
  if (rec) {
    const { data: itemsData, error: itemsError } = await admin
      .from("recommendation_items")
      .select("rank, skor_total, model_id")
      .eq("recommendation_id", rec.id)
      .order("rank", { ascending: true });
    if (itemsError) throw new Error(`gagal membaca recommendation_items: ${itemsError.message}`);
    recItems = ((itemsData ?? []) as Array<{
      rank: number;
      skor_total: number | string;
      model_id: string;
    }>).map((i) => ({
      rank: Number(i.rank),
      skor_total: Number(i.skor_total),
      model_id: i.model_id,
    }));
    for (const item of recItems) modelIds.push(item.model_id);
  }

  const [dealerMap, modelMap] = await Promise.all([
    muatPetaDealer(admin, dealerIds),
    muatPetaModel(admin, [...new Set(modelIds)]),
  ]);

  const rekomendasiTerakhir = rec
    ? {
        budget: Number(rec.budget),
        jarak_harian_km: Number(rec.jarak_harian_km),
        penumpang: Number(rec.penumpang),
        daya_rumah_va: Number(rec.daya_rumah_va),
        status: String(rec.status),
        items: recItems.map((i) => ({
          rank: i.rank,
          nama: modelMap.get(i.model_id) ?? "Model VinFast",
          skor_total: i.skor_total,
        })),
      }
    : null;

  return {
    chat_messages: chatMessages,
    rekomendasi_terakhir: rekomendasiTerakhir,
    bookings: bookings.map((b) => ({
      status: b.status,
      tanggal: b.tanggal,
      slot: b.slot,
      dealer: dealerMap.get(b.dealer_id) ?? "Dealer",
      model: modelMap.get(b.model_id) ?? "Model VinFast",
    })),
    sales_requests: requests.map((r) => ({
      dealer: dealerMap.get(r.dealer_id) ?? "Dealer",
      waktu: r.created_at,
      status: r.status,
    })),
  };
}

/**
 * Klasifikasi prospek lengkap: muat konteks → LLM (retry 1×) / fallback →
 * upsert `concerns`. Tidak melempar error ke pemanggil; kegagalan infrastruktur
 * di-log dan mengembalikan null.
 */
export async function klasifikasiProspek(userId: string): Promise<KlasifikasiResult | null> {
  let admin: AdminClient;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error(
      "[klasifikasi] admin client tidak tersedia:",
      err instanceof Error ? err.message : err,
    );
    return null;
  }

  try {
    const context = await muatKonteksProspek(admin, userId);
    const provider = getAiProvider();
    const result = await jalankanKlasifikasiProspek({
      context,
      generate: (messages) =>
        provider.chatJSON(messages, klasifikasiLlmSchema, {
          temperature: AI_DEFAULTS.temperature.classification,
          maxTokens: AI_DEFAULTS.maxTokens.classification,
          timeoutMs: AI_DEFAULTS.timeoutMs.classification,
        }),
    });

    const { error } = await admin.from("concerns").upsert(
      {
        user_id: userId,
        kategori_utama: result.kategori_utama,
        kategori_lain: result.kategori_lain,
        tingkat_minat: result.tingkat_minat,
        alasan: result.alasan,
        confidence: result.confidence,
        sumber_data: result.sumber_data,
        status: result.status,
        model_version: result.model_version,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) {
      console.error("[klasifikasi] gagal upsert concerns:", error.message);
      return null;
    }

    return result;
  } catch (err) {
    console.error("[klasifikasi] gagal:", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Hitung ulang `tingkat_minat` (aturan kode) lalu simpan ke `concerns`.
 * Dipanggil setiap booking dibuat/statusnya berubah dan saat sales_requests
 * dibuat. Jika baris `concerns` belum ada, klasifikasi dijalankan lebih dulu
 * (yang juga meng-upsert hasil aturan minat).
 */
export async function recomputeTingkatMinat(userId: string): Promise<TingkatMinat | null> {
  let admin: AdminClient;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error(
      "[recompute-minat] admin client tidak tersedia:",
      err instanceof Error ? err.message : err,
    );
    return null;
  }

  try {
    const [bookingsRes, requestsRes, concernRes] = await Promise.all([
      admin.from("bookings").select("status").eq("user_id", userId),
      admin.from("sales_requests").select("id").eq("user_id", userId).limit(1),
      admin.from("concerns").select("id").eq("user_id", userId).maybeSingle(),
    ]);
    if (bookingsRes.error) throw new Error(bookingsRes.error.message);
    if (requestsRes.error) throw new Error(requestsRes.error.message);
    if (concernRes.error) throw new Error(concernRes.error.message);

    const tingkat = hitungTingkatMinat({
      statusBooking: ((bookingsRes.data ?? []) as Array<{ status: string }>).map((b) => b.status),
      punyaSalesRequest: (requestsRes.data ?? []).length > 0,
    });

    if (!concernRes.data) {
      // Baris concerns belum ada → klasifikasi dijalankan lebih dulu.
      const hasil = await klasifikasiProspek(userId);
      return hasil?.tingkat_minat ?? null;
    }

    const { error: updateError } = await admin
      .from("concerns")
      .update({ tingkat_minat: tingkat, updated_at: new Date().toISOString() })
      .eq("user_id", userId);
    if (updateError) throw new Error(updateError.message);

    return tingkat;
  } catch (err) {
    console.error("[recompute-minat] gagal:", err instanceof Error ? err.message : err);
    return null;
  }
}
