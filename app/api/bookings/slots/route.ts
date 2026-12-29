import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { bookingSlotsQuerySchema } from "@/lib/booking/schema";
import {
  buildSlotAvailability,
  todayWib,
  type SlotAvailability,
} from "@/lib/booking/time";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/bookings/slots?dealerId=<uuid>&tanggal=YYYY-MM-DD
 * Mengembalikan seluruh slot jadwal dealer pada tanggal tsb beserta status
 * ketersediaan (tersedia / lewat / terisi). Slot terisi dicek lewat service
 * role karena RLS pembeli hanya melihat booking miliknya sendiri; detail
 * booking orang lain tidak dibocorkan.
 */
export async function GET(request: Request) {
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
      { error: "Ketersediaan slot hanya dapat dilihat oleh akun calon pembeli." },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const parsed = bookingSlotsQuerySchema.safeParse({
    dealerId: url.searchParams.get("dealerId") ?? "",
    tanggal: url.searchParams.get("tanggal") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Parameter tidak valid." },
      { status: 400 },
    );
  }
  const { dealerId, tanggal } = parsed.data;

  const now = new Date();
  const today = todayWib(now);
  if (tanggal < today) {
    return NextResponse.json(
      { error: "Tanggal sudah lewat. Pilih tanggal mulai hari ini (WIB)." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: dealer, error: dealerError } = await supabase
    .from("dealers")
    .select("id, nama, kota, jam_buka, jam_tutup, aktif")
    .eq("id", dealerId)
    .eq("aktif", true)
    .maybeSingle();
  if (dealerError) {
    console.error("[booking-slots] gagal membaca dealer:", dealerError.message);
    return NextResponse.json({ error: "Gagal memeriksa dealer." }, { status: 500 });
  }
  if (!dealer) {
    return NextResponse.json(
      { error: "Dealer tidak ditemukan atau tidak aktif." },
      { status: 404 },
    );
  }

  let bookedSlots: string[] = [];
  try {
    const admin = createAdminClient();
    const { data: rows, error } = await admin
      .from("bookings")
      .select("slot")
      .eq("dealer_id", dealerId)
      .eq("tanggal", tanggal)
      .in("status", ["diajukan", "dikonfirmasi"]);
    if (error) throw new Error(error.message);
    bookedSlots = ((rows ?? []) as Array<{ slot: string }>).map((r) => r.slot);
  } catch (err) {
    console.error(
      "[booking-slots] gagal membaca slot terisi:",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "Gagal memeriksa ketersediaan slot. Coba lagi." },
      { status: 500 },
    );
  }

  const slots: SlotAvailability[] = buildSlotAvailability({
    jamBuka: String(dealer.jam_buka),
    jamTutup: String(dealer.jam_tutup),
    tanggal,
    bookedSlots,
    now,
  });

  return NextResponse.json({
    dealer: {
      id: dealer.id as string,
      nama: dealer.nama as string,
      kota: dealer.kota as string,
      jam_buka: String(dealer.jam_buka).slice(0, 5),
      jam_tutup: String(dealer.jam_tutup).slice(0, 5),
    },
    tanggal,
    slots,
  });
}
