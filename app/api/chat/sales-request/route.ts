import { NextResponse, after } from "next/server";
import { z } from "zod";
import { klasifikasiProspek, recomputeTingkatMinat } from "@/lib/ai/classification";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const uuid = z.string().uuid();

/**
 * POST /api/chat/sales-request — "Minta dihubungi sales" dari halaman chat.
 * Body: { sessionId, dealerId, consent }
 *
 * Validasi server (PRD 3.3 & 4.2): dealer WAJIB dipilih & aktif, consent WAJIB
 * true, sesi milik pengguna. Simpan sales_requests + notifikasi
 * `permintaan_sales` untuk sales dealer tsb, lalu panggil stub klasifikasi.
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
    return NextResponse.json({ error: "Sesi Anda tidak valid. Silakan masuk kembali." }, { status: 401 });
  }
  if (current.profile.role !== "pembeli") {
    return NextResponse.json(
      { error: "Permintaan dihubungi sales hanya untuk akun calon pembeli." },
      { status: 403 },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") throw new Error("invalid");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
  const dealerId = typeof body.dealerId === "string" ? body.dealerId.trim() : "";
  const consent = body.consent === true;

  if (!dealerId) {
    return NextResponse.json({ error: "Dealer wajib dipilih." }, { status: 400 });
  }
  if (!uuid.safeParse(dealerId).success) {
    return NextResponse.json({ error: "Dealer tidak valid." }, { status: 400 });
  }
  if (!consent) {
    return NextResponse.json(
      { error: "Persetujuan dihubungi sales wajib dicentang." },
      { status: 400 },
    );
  }
  if (!sessionId || !uuid.safeParse(sessionId).success) {
    return NextResponse.json({ error: "Sesi chat tidak valid." }, { status: 400 });
  }

  const supabase = await createClient();

  // Sesi harus milik pengguna yang login.
  const { data: session, error: sessionError } = await supabase
    .from("chat_sessions")
    .select("id")
    .eq("id", sessionId)
    .eq("user_id", current.userId)
    .maybeSingle();
  if (sessionError) {
    return NextResponse.json({ error: "Gagal memeriksa sesi chat." }, { status: 500 });
  }
  if (!session) {
    return NextResponse.json({ error: "Sesi chat tidak ditemukan." }, { status: 404 });
  }

  // Dealer harus ada dan aktif.
  const { data: dealer, error: dealerError } = await supabase
    .from("dealers")
    .select("id, nama")
    .eq("id", dealerId)
    .eq("aktif", true)
    .maybeSingle();
  if (dealerError) {
    return NextResponse.json({ error: "Gagal memeriksa dealer." }, { status: 500 });
  }
  if (!dealer) {
    return NextResponse.json({ error: "Dealer tidak ditemukan atau tidak aktif." }, { status: 400 });
  }

  // Simpan permintaan (consent_followup diisi server = true).
  const { data: requestRow, error: insertError } = await supabase
    .from("sales_requests")
    .insert({
      user_id: current.userId,
      dealer_id: dealerId,
      session_id: sessionId,
      consent_followup: true,
      status: "baru",
    })
    .select("id")
    .single();

  if (insertError || !requestRow) {
    console.error("[sales-request] gagal menyimpan:", insertError?.message);
    return NextResponse.json({ error: "Gagal menyimpan permintaan. Coba lagi." }, { status: 500 });
  }

  // Notifikasi untuk semua sales dealer tsb (butuh service role).
  try {
    const admin = createAdminClient();
    const { data: salesUsers, error: salesError } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "sales")
      .eq("dealer_id", dealerId);
    if (salesError) throw new Error(salesError.message);

    if (salesUsers && salesUsers.length > 0) {
      const notifications = salesUsers.map((s) => ({
        user_id: s.id as string,
        tipe: "permintaan_sales",
        judul: "Permintaan dihubungi sales",
        isi: `${current.profile.nama} meminta dihubungi melalui chatbot untuk dealer ${dealer.nama as string}.`,
        link: "/sales/prospek",
        dibaca: false,
      }));
      const { error: notifError } = await admin.from("notifications").insert(notifications);
      if (notifError) throw new Error(notifError.message);
    }
  } catch (err) {
    // Permintaan sudah tersimpan; kegagalan notifikasi tidak membatalkannya.
    console.error(
      "[sales-request] notifikasi gagal:",
      err instanceof Error ? err.message : err,
    );
  }

  // PRD 5.4: permintaan sales dibuat → klasifikasi prospek + hitung ulang
  // tingkat_minat dijalankan async setelah respons.
  after(async () => {
    try {
      await klasifikasiProspek(current.userId);
      await recomputeTingkatMinat(current.userId);
    } catch (err) {
      console.error(
        "[sales-request] klasifikasi prospek gagal:",
        err instanceof Error ? err.message : err,
      );
    }
  });

  return NextResponse.json({
    ok: true,
    requestId: requestRow.id as string,
    dealer: { id: dealer.id as string, nama: dealer.nama as string },
  });
}
