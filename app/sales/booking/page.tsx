import type { Metadata } from "next";
import Link from "next/link";
import { SalesBookingList, type SalesBookingRow } from "@/components/booking/sales-booking-list";
import { requireRole } from "@/lib/auth/server";
import {
  BOOKING_STATUSES,
  STATUS_LABEL,
  isBookingStatus,
  type BookingStatus,
} from "@/lib/booking/status";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Booking Dealer — Sales VinFast Cocok" };

type BookingDbRow = {
  id: string;
  user_id: string;
  model_id: string;
  tanggal: string;
  slot: string;
  status: string;
  catatan: string | null;
  created_at: string;
};

const FILTER_TABS: Array<{ value: BookingStatus | "semua"; label: string }> = [
  { value: "semua", label: "Semua" },
  ...BOOKING_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] })),
];

export default async function SalesBookingPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const current = await requireRole(["sales"]);
  const { status: statusParam } = await searchParams;
  const dealerId = current.profile.dealer_id;

  if (!dealerId) {
    return (
      <section className="mx-auto max-w-4xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Booking test drive dealer
        </h1>
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          Akun sales ini belum terhubung ke dealer mana pun sehingga belum ada booking yang dapat
          dikelola. Hubungi admin untuk mengatur dealer akun.
        </p>
      </section>
    );
  }

  const filter: BookingStatus | "semua" =
    statusParam && isBookingStatus(statusParam) ? statusParam : "semua";

  const supabase = await createClient();
  const { data: bookingData, error: bookingError } = await supabase
    .from("bookings")
    .select("id, user_id, model_id, tanggal, slot, status, catatan, created_at")
    .eq("dealer_id", dealerId)
    .order("tanggal", { ascending: false })
    .order("slot", { ascending: false })
    .limit(100);

  const bookings = (bookingData ?? []) as BookingDbRow[];
  const modelIds = [...new Set(bookings.map((b) => b.model_id))];
  const userIds = [...new Set(bookings.map((b) => b.user_id))];

  const [modelsRes, profilesRes] = await Promise.all([
    modelIds.length
      ? supabase.from("car_models").select("id, nama, varian").in("id", modelIds)
      : Promise.resolve({ data: [] }),
    userIds.length
      ? supabase.from("profiles").select("id, nama, email, telepon").in("id", userIds)
      : Promise.resolve({ data: [] }),
  ]);

  const modelMap = new Map(
    ((modelsRes.data ?? []) as Array<{ id: string; nama: string; varian: string | null }>).map(
      (m) => [m.id, m.varian ? `${m.nama} ${m.varian}` : m.nama],
    ),
  );
  const profileMap = new Map(
    (
      (profilesRes.data ?? []) as Array<{
        id: string;
        nama: string;
        email: string | null;
        telepon: string | null;
      }>
    ).map((p) => [p.id, p]),
  );

  const counts = new Map<BookingStatus | "semua", number>([["semua", bookings.length]]);
  for (const s of BOOKING_STATUSES) counts.set(s, 0);
  for (const b of bookings) {
    if (isBookingStatus(b.status)) {
      counts.set(b.status, (counts.get(b.status) ?? 0) + 1);
    }
  }

  const rows: SalesBookingRow[] = bookings
    .filter((b) => filter === "semua" || b.status === filter)
    .map((b) => {
      const p = profileMap.get(b.user_id);
      return {
        id: b.id,
        tanggal: b.tanggal,
        slot: b.slot,
        status: isBookingStatus(b.status) ? b.status : "diajukan",
        catatan: b.catatan,
        created_at: b.created_at,
        pembeliNama: p?.nama ?? "Pembeli",
        pembeliEmail: p?.email ?? null,
        pembeliTelepon: p?.telepon ?? null,
        modelNama: modelMap.get(b.model_id) ?? "Model tidak tersedia",
      };
    });

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <div>
        <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
          Halaman sales dealer
        </p>
        <h1 className="mt-3 font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink dark:text-zinc-100 sm:text-4xl">
          Booking test drive dealer
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Kelola booking test drive untuk dealer Anda: konfirmasi booking yang diajukan, tandai
          selesai setelah test drive, atau batalkan. Setiap perubahan status tercatat di riwayat dan
          mengirim notifikasi ke pembeli.
        </p>
      </div>

      <nav aria-label="Filter status booking" className="flex flex-wrap gap-1.5">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.value;
          return (
            <Link
              key={tab.value}
              href={tab.value === "semua" ? "/sales/booking" : `/sales/booking?status=${tab.value}`}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                  : "rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }
            >
              {tab.label} ({counts.get(tab.value) ?? 0})
            </Link>
          );
        })}
      </nav>

      {bookingError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          Gagal memuat booking dealer. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <SalesBookingList rows={rows} />
      )}
    </section>
  );
}
