import { NextResponse, after } from "next/server";
import { klasifikasiProspek, recomputeTingkatMinat } from "@/lib/ai/classification";
import { recordEvent } from "@/lib/events";
import { getCurrentUser } from "@/lib/auth/server";
import { isSupabaseConfigured } from "@/lib/auth/types";
import { buildBookingCreatedNotifications } from "@/lib/booking/notifications";
import { createBookingSchema } from "@/lib/booking/schema";
import {
  isBookingInPast,
  isSlotInSchedule,
  normalizeSlot,
  slotKey,
  todayWib,
} from "@/lib/booking/time";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function namaLengkap(nama: string, varian: string | null): string {
  return varian ? `${nama} ${varian}` : nama;
}

/**
 * POST /api/bookings — buat booking test drive (khusus pembeli).
 * Body: { model_id, dealer_id, tanggal, slot, nama, telepon?, catatan?, consent: true }
 *
 * Validasi server (PRD 4.2): model & dealer aktif, tanggal ≥ hari ini WIB,
 * slot sesuai jam operasional dealer dan belum lewat, kapasitas 1 booking
 * aktif per (dealer, tanggal, slot), consent wajib (server mengisi
 * consent_followup = true; kolom DB tanpa default). Efek samping: riwayat
 * status, notifikasi booking_baru untuk sales dealer + status_booking untuk
 * pembeli, dan recomputeTingkatMinat().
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
      { error: "Booking test drive hanya dapat dibuat oleh akun calon pembeli." },
      { status: 403 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = createBookingSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input booking tidak valid." },
      { status: 400 },
    );
  }
  const input = parsed.data;

  const slotNormalized = normalizeSlot(input.slot);
  const slotKeyValue = slotKey(input.slot);
  if (!slotNormalized || !slotKeyValue) {
    return NextResponse.json({ error: "Slot jam tidak valid." }, { status: 400 });
  }

  const now = new Date();
  if (input.tanggal < todayWib(now)) {
    return NextResponse.json(
      { error: "Tanggal booking sudah lewat. Pilih tanggal mulai hari ini (WIB)." },
      { status: 400 },
    );
  }

  const supabase = await createClient();

  // Dealer harus ada & aktif; ambil jam operasional untuk validasi slot.
  const { data: dealer, error: dealerError } = await supabase
    .from("dealers")
    .select("id, nama, jam_buka, jam_tutup, aktif")
    .eq("id", input.dealer_id)
    .eq("aktif", true)
    .maybeSingle();
  if (dealerError) {
    console.error("[booking] gagal membaca dealer:", dealerError.message);
    return NextResponse.json({ error: "Gagal memeriksa dealer." }, { status: 500 });
  }
  if (!dealer) {
    return NextResponse.json(
      { error: "Dealer tidak ditemukan atau tidak aktif." },
      { status: 400 },
    );
  }

  const jamBuka = String(dealer.jam_buka);
  const jamTutup = String(dealer.jam_tutup);
  if (!isSlotInSchedule(slotKeyValue, jamBuka, jamTutup)) {
    return NextResponse.json(
      { error: "Slot jam tidak sesuai jam operasional dealer." },
      { status: 400 },
    );
  }

  if (isBookingInPast(input.tanggal, slotKeyValue, now)) {
    return NextResponse.json(
      { error: "Slot tersebut sudah lewat. Pilih tanggal atau jam lain." },
      { status: 400 },
    );
  }

  // Model harus ada & aktif.
  const { data: model, error: modelError } = await supabase
    .from("car_models")
    .select("id, nama, varian, aktif")
    .eq("id", input.model_id)
    .eq("aktif", true)
    .maybeSingle();
  if (modelError) {
    console.error("[booking] gagal membaca model:", modelError.message);
    return NextResponse.json({ error: "Gagal memeriksa model." }, { status: 500 });
  }
  if (!model) {
    return NextResponse.json(
      { error: "Model tidak ditemukan atau tidak aktif." },
      { status: 400 },
    );
  }

  // Cek slot terisi memakai service role (RLS pembeli hanya melihat booking sendiri).
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error(
      "[booking] admin client tidak tersedia:",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { error: "Konfigurasi server belum lengkap. Hubungi admin." },
      { status: 500 },
    );
  }

  const { data: existing, error: existingError } = await admin
    .from("bookings")
    .select("id")
    .eq("dealer_id", input.dealer_id)
    .eq("tanggal", input.tanggal)
    .eq("slot", slotNormalized)
    .in("status", ["diajukan", "dikonfirmasi"])
    .limit(1);
  if (existingError) {
    console.error("[booking] gagal memeriksa slot:", existingError.message);
    return NextResponse.json({ error: "Gagal memeriksa ketersediaan slot." }, { status: 500 });
  }
  if (existing && existing.length > 0) {
    return NextResponse.json(
      { error: "Slot tersebut sudah terisi. Silakan pilih slot lain." },
      { status: 409 },
    );
  }

  // Simpan nama & nomor telepon terbaru ke profil (form booking kini menggantikan
  // halaman profil). Profil tetap dipakai sales untuk menampilkan kontak prospek.
  const { error: profileError } = await supabase
    .from("profiles")
    .update({ nama: input.nama, telepon: input.telepon })
    .eq("id", current.userId);
  if (profileError) {
    console.error("[booking] gagal memperbarui kontak profil:", profileError.message);
    return NextResponse.json(
      { error: "Gagal menyimpan nama/nomor telepon. Coba lagi beberapa saat lagi." },
      { status: 500 },
    );
  }

  // Insert via sesi pembeli (RLS bookings_insert_own); consent_followup diisi server.
  const { data: inserted, error: insertError } = await supabase
    .from("bookings")
    .insert({
      user_id: current.userId,
      model_id: input.model_id,
      dealer_id: input.dealer_id,
      tanggal: input.tanggal,
      slot: slotNormalized,
      status: "diajukan",
      catatan: input.catatan,
      consent_followup: true,
    })
    .select("id, tanggal, slot, status, catatan")
    .single();

  if (insertError || !inserted) {
    if (insertError?.code === "23505") {
      return NextResponse.json(
        { error: "Slot tersebut baru saja terisi. Silakan pilih slot lain." },
        { status: 409 },
      );
    }
    console.error("[booking] gagal menyimpan booking:", insertError?.message);
    return NextResponse.json(
      { error: "Gagal menyimpan booking. Coba lagi beberapa saat lagi." },
      { status: 500 },
    );
  }

  const bookingId = inserted.id as string;
  const bookingTanggal = String(inserted.tanggal);
  const bookingSlot = String(inserted.slot);

  // Riwayat status awal (booking dibuat → diajukan).
  const { error: historyError } = await supabase.from("booking_status_history").insert({
    booking_id: bookingId,
    status_lama: null,
    status_baru: "diajukan",
    diubah_oleh: current.userId,
  });
  if (historyError) {
    console.error("[booking] gagal mencatat riwayat:", historyError.message);
  }

  // Notifikasi: booking_baru untuk sales dealer + status_booking untuk pembeli.
  try {
    const { data: salesUsers, error: salesError } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "sales")
      .eq("dealer_id", input.dealer_id);
    if (salesError) throw new Error(salesError.message);

    const rows = buildBookingCreatedNotifications(
      {
        bookingId,
        userId: current.userId,
        pembeliNama: input.nama,
        modelNama: namaLengkap(String(model.nama), (model.varian as string | null) ?? null),
        dealerNama: String(dealer.nama),
        tanggal: bookingTanggal,
        slot: bookingSlot,
      },
      ((salesUsers ?? []) as Array<{ id: string }>).map((s) => s.id),
    );
    if (rows.length > 0) {
      const { error: notifError } = await admin.from("notifications").insert(rows);
      if (notifError) throw new Error(notifError.message);
    }
  } catch (err) {
    // Booking sudah tersimpan; kegagalan notifikasi tidak membatalkannya.
    console.error("[booking] notifikasi gagal:", err instanceof Error ? err.message : err);
  }

  // PRD 5.4: klasifikasi prospek + hitung ulang tingkat_minat dijalankan async
  // setelah respons (tidak memblokir UI).
  after(async () => {
    await recordEvent({
      name: "booking_created",
      userId: current.userId,
      props: {
        booking_id: bookingId,
        model_id: input.model_id,
        dealer_id: input.dealer_id,
      },
    });
    try {
      await klasifikasiProspek(current.userId);
      await recomputeTingkatMinat(current.userId);
    } catch (err) {
      console.error(
        "[booking] klasifikasi/recompute prospek gagal:",
        err instanceof Error ? err.message : err,
      );
    }
  });

  return NextResponse.json(
    {
      ok: true,
      booking: {
        id: bookingId,
        model_id: input.model_id,
        dealer_id: input.dealer_id,
        tanggal: bookingTanggal,
        slot: slotKeyValue,
        status: String(inserted.status),
        catatan: (inserted.catatan as string | null) ?? null,
      },
    },
    { status: 201 },
  );
}
