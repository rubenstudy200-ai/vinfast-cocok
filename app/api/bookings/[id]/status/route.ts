import { NextResponse, after } from "next/server";
import { z } from "zod";
import { recomputeTingkatMinat } from "@/lib/ai/classification";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { buildStatusChangedNotification } from "@/lib/booking/notifications";
import { bookingStatusSchema } from "@/lib/booking/schema";
import {
  evaluateTransition,
  isBookingStatus,
  type BookingStatus,
} from "@/lib/booking/status";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const uuid = z.string().uuid();

function namaLengkap(nama: string, varian: string | null): string {
  return varian ? `${nama} ${varian}` : nama;
}

/**
 * POST /api/bookings/[id]/status — ubah status booking.
 * Body: { aksi: "konfirmasi" | "selesaikan" | "batal" }
 *
 * Validasi transisi + role di server (PRD 4.2). Update bersyarat
 * `.eq("status", statusLama)` agar aman dari balapan. Setiap perubahan
 * dicatat di booking_status_history, membuat notifikasi untuk pembeli, dan
 * memanggil recomputeTingkatMinat(user pemilik booking).
 */
export async function POST(
  request: Request,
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

  const { id } = await params;
  if (!uuid.safeParse(id).success) {
    return NextResponse.json({ error: "ID booking tidak valid." }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }
  const parsed = bookingStatusSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Aksi tidak valid." },
      { status: 400 },
    );
  }
  const { aksi } = parsed.data;

  const supabase = await createClient();

  // RLS: pembeli hanya melihat booking sendiri, sales hanya dealer sendiri, admin semua.
  const { data: bookingRow, error: bookingError } = await supabase
    .from("bookings")
    .select("id, user_id, model_id, dealer_id, tanggal, slot, status")
    .eq("id", id)
    .maybeSingle();
  if (bookingError) {
    console.error("[booking-status] gagal membaca booking:", bookingError.message);
    return NextResponse.json({ error: "Gagal memuat booking." }, { status: 500 });
  }
  if (!bookingRow) {
    return NextResponse.json({ error: "Booking tidak ditemukan." }, { status: 404 });
  }

  const statusLama = bookingRow.status;
  if (!isBookingStatus(statusLama)) {
    return NextResponse.json({ error: "Status booking tidak dikenal." }, { status: 500 });
  }

  const role = current.profile.role;
  const adalahPemilik = bookingRow.user_id === current.userId;
  const salesDealerTerkait =
    role === "sales" && current.profile.dealer_id !== null && current.profile.dealer_id === bookingRow.dealer_id;

  const transition = evaluateTransition({
    statusLama,
    aksi,
    role,
    adalahPemilik,
    salesDealerTerkait,
  });
  if (!transition.ok) {
    // 403 untuk masalah izin peran; 409 untuk transisi status yang tidak sah.
    const statusCode = transition.code === "role_tidak_diizinkan" ? 403 : 409;
    return NextResponse.json({ error: transition.error }, { status: statusCode });
  }
  const statusBaru: BookingStatus = transition.statusBaru;

  // Update bersyarat: hanya berhasil bila status di DB masih sama dengan yang dibaca.
  const { data: updated, error: updateError } = await supabase
    .from("bookings")
    .update({ status: statusBaru, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", statusLama)
    .select("id, status")
    .maybeSingle();

  if (updateError) {
    console.error("[booking-status] gagal mengubah status:", updateError.message);
    return NextResponse.json({ error: "Gagal mengubah status booking." }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json(
      { error: "Status booking sudah berubah. Muat ulang halaman lalu coba lagi." },
      { status: 409 },
    );
  }

  // Riwayat perubahan status.
  const { error: historyError } = await supabase.from("booking_status_history").insert({
    booking_id: id,
    status_lama: statusLama,
    status_baru: statusBaru,
    diubah_oleh: current.userId,
  });
  if (historyError) {
    console.error("[booking-status] gagal mencatat riwayat:", historyError.message);
  }

  // Notifikasi untuk pembeli (service role; RLS notifications tidak mengizinkan insert biasa).
  try {
    const admin = createAdminClient();
    const [{ data: model }, { data: dealer }, { data: pemilik }] = await Promise.all([
      admin.from("car_models").select("nama, varian").eq("id", bookingRow.model_id).maybeSingle(),
      admin.from("dealers").select("nama").eq("id", bookingRow.dealer_id).maybeSingle(),
      admin.from("profiles").select("nama").eq("id", bookingRow.user_id).maybeSingle(),
    ]);
    const notif = buildStatusChangedNotification(
      {
        bookingId: id,
        userId: String(bookingRow.user_id),
        pembeliNama: String(pemilik?.nama ?? "Pembeli"),
        modelNama: namaLengkap(
          String(model?.nama ?? "VinFast"),
          (model?.varian as string | null) ?? null,
        ),
        dealerNama: String(dealer?.nama ?? "dealer"),
        tanggal: String(bookingRow.tanggal),
        slot: String(bookingRow.slot),
      },
      statusBaru,
    );
    const { error: notifError } = await admin.from("notifications").insert(notif);
    if (notifError) throw new Error(notifError.message);
  } catch (err) {
    console.error(
      "[booking-status] notifikasi gagal:",
      err instanceof Error ? err.message : err,
    );
  }

  // PRD 5.4: setiap status booking berubah → hitung ulang tingkat_minat
  // (async setelah respons, tidak memblokir UI).
  after(async () => {
    try {
      await recomputeTingkatMinat(String(bookingRow.user_id));
    } catch (err) {
      console.error(
        "[booking-status] recomputeTingkatMinat gagal:",
        err instanceof Error ? err.message : err,
      );
    }
  });

  return NextResponse.json({
    ok: true,
    booking: { id, status: statusBaru },
  });
}
