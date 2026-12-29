import type { Metadata } from "next";
import Link from "next/link";
import { BookingClient, type BookingDealerOption, type BookingModelOption } from "@/components/booking/booking-client";
import { requireRole } from "@/lib/auth/server";
import {
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  isBookingStatus,
} from "@/lib/booking/status";
import { createClient } from "@/lib/supabase/server";
import { formatJamSlot, formatTanggalPanjang } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Booking Test Drive — VinFast Cocok" };

type BookingListRow = {
  id: string;
  model_id: string;
  dealer_id: string;
  tanggal: string;
  slot: string;
  status: string;
  created_at: string;
};

export default async function BookingPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string }>;
}) {
  const current = await requireRole(["pembeli"]);
  const { model: modelParam } = await searchParams;

  const supabase = await createClient();
  const [modelsRes, dealersRes, bookingsRes] = await Promise.all([
    supabase.from("car_models").select("id, nama, varian").eq("aktif", true).order("nama"),
    supabase
      .from("dealers")
      .select("id, nama, kota, jam_buka, jam_tutup")
      .eq("aktif", true)
      .order("nama"),
    supabase
      .from("bookings")
      .select("id, model_id, dealer_id, tanggal, slot, status, created_at")
      .eq("user_id", current.userId)
      .order("tanggal", { ascending: false })
      .order("slot", { ascending: false })
      .limit(50),
  ]);

  const models = ((modelsRes.data ?? []) as BookingModelOption[]).map((m) => ({
    id: m.id,
    nama: m.nama,
    varian: m.varian ?? null,
  }));
  const dealers = ((dealersRes.data ?? []) as BookingDealerOption[]).map((d) => ({
    id: d.id,
    nama: d.nama,
    kota: d.kota,
    jam_buka: String(d.jam_buka),
    jam_tutup: String(d.jam_tutup),
  }));
  const bookings = (bookingsRes.data ?? []) as BookingListRow[];

  // Nama model/dealer untuk daftar booking (bisa jadi model/dealer sudah nonaktif).
  const modelIds = [...new Set(bookings.map((b) => b.model_id))];
  const dealerIds = [...new Set(bookings.map((b) => b.dealer_id))];
  const [bookingModelsRes, bookingDealersRes] = await Promise.all([
    modelIds.length
      ? supabase.from("car_models").select("id, nama, varian").in("id", modelIds)
      : Promise.resolve({ data: [] }),
    dealerIds.length
      ? supabase.from("dealers").select("id, nama, kota").in("id", dealerIds)
      : Promise.resolve({ data: [] }),
  ]);
  const modelMap = new Map(
    ((bookingModelsRes.data ?? []) as Array<{ id: string; nama: string; varian: string | null }>).map(
      (m) => [m.id, m.varian ? `${m.nama} ${m.varian}` : m.nama],
    ),
  );
  const dealerMap = new Map(
    ((bookingDealersRes.data ?? []) as Array<{ id: string; nama: string; kota: string }>).map((d) => [
      d.id,
      `${d.nama} · ${d.kota}`,
    ]),
  );

  const loadError = bookingsRes.error ?? modelsRes.error ?? dealersRes.error;

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
          Halaman calon pembeli
        </p>
        <h1 className="mt-3 font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink dark:text-zinc-100 sm:text-4xl">
          Booking test drive
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Pilih model, dealer resmi atau dealer simulasi yang aktif, tanggal, dan slot test drive.
          Booking akan berstatus <strong>Diajukan</strong> hingga dikonfirmasi oleh sales dealer.
        </p>
      </div>

      {loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          Sebagian data belum dapat dimuat. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : null}

      <BookingClient models={models} dealers={dealers} initialModelId={modelParam} />

      <section aria-labelledby="daftar-booking" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2
            id="daftar-booking"
            className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            Booking saya
          </h2>
          <p className="text-xs text-zinc-500">{bookings.length} booking terbaru</p>
        </div>

        {bookings.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
            Belum ada booking test drive. Buat booking melalui formulir di atas.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {bookings.map((b) => {
              const status = isBookingStatus(b.status) ? b.status : "diajukan";
              return (
                <li
                  key={b.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {modelMap.get(b.model_id) ?? "Model tidak tersedia"}
                      </p>
                      <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
                        {dealerMap.get(b.dealer_id) ?? "Dealer tidak tersedia"}
                      </p>
                      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                        {formatTanggalPanjang(b.tanggal)} · pukul {formatJamSlot(b.slot)} WIB
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASS[status]}`}
                      >
                        {STATUS_LABEL[status]}
                      </span>
                      <Link
                        href={`/booking/${b.id}`}
                        className="text-sm font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                      >
                        Lihat detail
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
}
