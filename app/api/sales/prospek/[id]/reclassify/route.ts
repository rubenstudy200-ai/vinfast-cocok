import { NextResponse } from "next/server";
import { z } from "zod";
import { klasifikasiProspek } from "@/lib/ai/classification";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const uuid = z.string().uuid();

/**
 * POST /api/sales/prospek/[id]/reclassify — klasifikasi ulang manual oleh
 * sales untuk prospek dealer sendiri (PRD 5.4: percobaan ulang manual).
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
      { error: "Hanya sales dealer yang dapat menjalankan klasifikasi prospek." },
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
    return NextResponse.json({ error: "ID prospek tidak valid." }, { status: 400 });
  }

  const supabase = await createClient();
  const [bookingRes, requestRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("id")
      .eq("user_id", id)
      .eq("dealer_id", dealerId)
      .eq("consent_followup", true)
      .limit(1),
    supabase
      .from("sales_requests")
      .select("id")
      .eq("user_id", id)
      .eq("dealer_id", dealerId)
      .eq("consent_followup", true)
      .limit(1),
  ]);
  if (bookingRes.error || requestRes.error) {
    console.error(
      "[reclassify] gagal memeriksa prospek:",
      bookingRes.error?.message ?? requestRes.error?.message,
    );
    return NextResponse.json({ error: "Gagal memeriksa prospek." }, { status: 500 });
  }
  const terhubung =
    (bookingRes.data ?? []).length > 0 || (requestRes.data ?? []).length > 0;
  if (!terhubung) {
    return NextResponse.json(
      { error: "Prospek tidak ditemukan atau bukan prospek dealer Anda." },
      { status: 404 },
    );
  }

  const hasil = await klasifikasiProspek(id);
  if (!hasil) {
    return NextResponse.json(
      { error: "Klasifikasi gagal dijalankan. Coba lagi beberapa saat lagi." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    hasil: {
      kategori_utama: hasil.kategori_utama,
      kategori_lain: hasil.kategori_lain,
      tingkat_minat: hasil.tingkat_minat,
      status: hasil.status,
      model_version: hasil.model_version,
    },
  });
}
