import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuid = z.string().uuid();

/**
 * POST /api/sales-requests/[id]/follow-up — sales dealer terkait menandai
 * permintaan "Minta dihubungi sales" menjadi `ditindaklanjuti`.
 * Validasi role & kepemilikan dealer di server; RLS membatasi baris ke dealer sendiri.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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
  if (current.profile.role !== "sales") {
    return NextResponse.json(
      { error: "Hanya sales dealer yang dapat menindaklanjuti permintaan sales." },
      { status: 403 },
    );
  }
  const dealerId = current.profile.dealer_id;
  if (!dealerId) {
    return NextResponse.json(
      { error: "Akun sales belum terhubung ke dealer." },
      { status: 403 },
    );
  }

  const { id } = await params;
  if (!uuid.safeParse(id).success) {
    return NextResponse.json({ error: "ID permintaan tidak valid." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("sales_requests")
    .select("id, dealer_id, status")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("[follow-up] gagal membaca permintaan:", readError.message);
    return NextResponse.json({ error: "Gagal memuat permintaan." }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "Permintaan tidak ditemukan." }, { status: 404 });
  }
  if (existing.dealer_id !== dealerId) {
    return NextResponse.json(
      { error: "Permintaan ini bukan untuk dealer Anda." },
      { status: 403 },
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from("sales_requests")
    .update({ status: "ditindaklanjuti", updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("dealer_id", dealerId)
    .select("id, status, updated_at")
    .maybeSingle();
  if (updateError) {
    console.error("[follow-up] gagal memperbarui permintaan:", updateError.message);
    return NextResponse.json({ error: "Gagal memperbarui permintaan." }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json({ error: "Permintaan tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    request: {
      id: String(updated.id),
      status: String(updated.status),
      updated_at: String(updated.updated_at),
    },
  });
}
