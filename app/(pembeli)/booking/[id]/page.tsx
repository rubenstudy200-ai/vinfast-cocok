import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { BookingDetailActions } from "@/components/booking/booking-detail-actions";
import { requireRole } from "@/lib/auth/server";
import {
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  availableActions,
  isBookingStatus,
} from "@/lib/booking/status";
import { createClient } from "@/lib/supabase/server";
import {
  formatJamSlot,
  formatRupiah,
  formatTanggalPanjang,
  formatTanggalWaktu,
} from "@/lib/utils/format";

export const metadata: Metadata = { title: "Detail Booking — VinFast Cocok" };

type BookingRow = {
  id: string;
  user_id: string;
  model_id: string;
  dealer_id: string;
  tanggal: string;
  slot: string;
  status: string;
  catatan: string | null;
  consent_followup: boolean;
  created_at: string;
  updated_at: string;
};

type HistoryRow = {
  id: string;
  status_lama: string | null;
  status_baru: string;
  created_at: string;
};

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const current = await requireRole(["pembeli"]);
  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    return <BookingNotFound />;
  }

  const supabase = await createClient();
  const { data: bookingData, error: bookingError } = await supabase
    .from("bookings")
    .select(
      "id, user_id, model_id, dealer_id, tanggal, slot, status, catatan, consent_followup, created_at, updated_at",
    )
    .eq("id", id)
    .maybeSingle();

  if (bookingError || !bookingData) {
    return <BookingNotFound />;
  }

  const booking = bookingData as BookingRow;
  const status = isBookingStatus(booking.status) ? booking.status : "diajukan";

  const [modelRes, dealerRes, historyRes] = await Promise.all([
    supabase
      .from("car_models")
      .select("nama, varian, harga_otr, sumber_url, diambil_pada")
      .eq("id", booking.model_id)
      .maybeSingle(),
    supabase
      .from("dealers")
      .select("nama, kota, alamat, telepon, sumber")
      .eq("id", booking.dealer_id)
      .maybeSingle(),
    supabase
      .from("booking_status_history")
      .select("id, status_lama, status_baru, created_at")
      .eq("booking_id", id)
      .order("created_at", { ascending: true }),
  ]);

  const model = modelRes.data as {
    nama: string;
    varian: string | null;
    harga_otr: number | null;
    sumber_url: string | null;
    diambil_pada: string | null;
  } | null;
  const dealer = dealerRes.data as {
    nama: string;
    kota: string;
    alamat: string | null;
    telepon: string | null;
    sumber: string;
  } | null;
  const history = (historyRes.data ?? []) as HistoryRow[];

  const actions = availableActions({
    status,
    role: "pembeli",
    adalahPemilik: booking.user_id === current.userId,
    salesDealerTerkait: false,
  });

  const modelName = model ? (model.varian ? `${model.nama} ${model.varian}` : model.nama) : "Model tidak tersedia";

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          href="/booking"
          className="text-sm font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400"
        >
          ← Kembali ke daftar booking
        </Link>
      </div>

      <article className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Detail booking test drive
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {modelName}
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {dealer ? `${dealer.nama} · ${dealer.kota}` : "Dealer tidak tersedia"}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_BADGE_CLASS[status]}`}
          >
            {STATUS_LABEL[status]}
          </span>
        </div>

        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950/60">
            <dt className="text-xs text-zinc-500">Tanggal</dt>
            <dd className="mt-0.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {formatTanggalPanjang(booking.tanggal)}
            </dd>
          </div>
          <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950/60">
            <dt className="text-xs text-zinc-500">Slot jam</dt>
            <dd className="mt-0.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {formatJamSlot(booking.slot)} WIB (durasi 60 menit)
            </dd>
          </div>
          <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950/60">
            <dt className="text-xs text-zinc-500">Harga indikatif model</dt>
            <dd className="mt-0.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {model?.harga_otr !== null && model?.harga_otr !== undefined
                ? formatRupiah(model.harga_otr)
                : "data belum tersedia"}
            </dd>
            <dd className="mt-0.5 text-[11px] leading-4 text-zinc-500">
              OTR indikatif Jakarta · harga dapat berubah
              {model?.diambil_pada ? ` · diambil ${formatTanggalPanjang(model.diambil_pada)}` : ""}
              {model?.sumber_url ? (
                <>
                  {" · "}
                  <a
                    href={model.sumber_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2"
                  >
                    Sumber
                  </a>
                </>
              ) : null}
            </dd>
          </div>
          <div className="rounded-xl bg-zinc-50 p-3 dark:bg-zinc-950/60">
            <dt className="text-xs text-zinc-500">Persetujuan dihubungi sales</dt>
            <dd className="mt-0.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {booking.consent_followup ? "Disetujui (consent tercatat)" : "Tidak"}
            </dd>
          </div>
          {dealer ? (
            <div className="rounded-xl bg-zinc-50 p-3 sm:col-span-2 dark:bg-zinc-950/60">
              <dt className="text-xs text-zinc-500">Lokasi dealer</dt>
              <dd className="mt-0.5 text-sm text-zinc-800 dark:text-zinc-200">
                {dealer.alamat ?? "Alamat belum tersedia"}
                {dealer.telepon ? ` · ${dealer.telepon}` : ""}
              </dd>
              {dealer.sumber ? (
                <dd className="mt-0.5 text-[11px] text-zinc-500">
                  Sumber data dealer: {dealer.sumber}
                </dd>
              ) : null}
            </div>
          ) : null}
          <div className="rounded-xl bg-zinc-50 p-3 sm:col-span-2 dark:bg-zinc-950/60">
            <dt className="text-xs text-zinc-500">Catatan</dt>
            <dd className="mt-0.5 whitespace-pre-wrap text-sm text-zinc-800 dark:text-zinc-200">
              {booking.catatan?.trim() ? booking.catatan : "—"}
            </dd>
          </div>
        </dl>

        <div className="mt-4">
          <BookingDetailActions bookingId={booking.id} actions={actions} />
          {status === "selesai" || status === "batal" ? (
            <p className="text-xs text-zinc-500">
              Booking berstatus {STATUS_LABEL[status]} bersifat final dan tidak dapat diubah lagi.
            </p>
          ) : null}
        </div>

        <p className="mt-4 text-xs leading-5 text-zinc-500">
          Dibuat {formatTanggalWaktu(booking.created_at)} · terakhir diperbarui{" "}
          {formatTanggalWaktu(booking.updated_at)}. Setiap perubahan status dicatat pada riwayat
          di bawah dan dikirim sebagai notifikasi.
        </p>
      </article>

      <section
        aria-labelledby="riwayat-status"
        className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2
          id="riwayat-status"
          className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Riwayat status booking
        </h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">Riwayat status belum tersedia.</p>
        ) : (
          <ol className="mt-3 space-y-3">
            {history.map((h) => (
              <li key={h.id} className="flex gap-3 text-sm">
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-600"
                />
                <div>
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">
                    {h.status_lama && isBookingStatus(h.status_lama)
                      ? `${STATUS_LABEL[h.status_lama]} → `
                      : "Dibuat → "}
                    {isBookingStatus(h.status_baru) ? STATUS_LABEL[h.status_baru] : h.status_baru}
                  </p>
                  <p className="text-xs text-zinc-500">{formatTanggalWaktu(h.created_at)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}

function BookingNotFound() {
  return (
    <section className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
        Booking tidak ditemukan
      </h1>
      <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Booking ini tidak ada atau bukan milik akun Anda.
      </p>
      <Link
        href="/booking"
        className="inline-block rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
      >
        Kembali ke halaman booking
      </Link>
    </section>
  );
}
