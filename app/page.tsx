import type { Metadata } from "next";
import Link from "next/link";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/server";
import {
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  isBookingStatus,
} from "@/lib/booking/status";
import { todayWib } from "@/lib/booking/time";
import { createClient } from "@/lib/supabase/server";
import { formatJamSlot, formatTanggalPanjang } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Dashboard — VinFast Cocok" };

type MenuItem = {
  nomor: string;
  href: string;
  judul: string;
  deskripsi: string;
  meta: string;
  utama?: boolean;
};

function ArrowRight({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path d="M3 10h13M11 4.5 16.5 10 11 15.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export default async function PembeliDashboardPage() {
  const current = await requireRole(["pembeli"]);
  const supabase = await createClient();

  const [unreadRes, recCountRes, bookingsRes] = await Promise.all([
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", current.userId)
      .eq("dibaca", false),
    supabase
      .from("recommendations")
      .select("id", { count: "exact", head: true })
      .eq("user_id", current.userId),
    supabase
      .from("bookings")
      .select("id, tanggal, slot, status, model_id, dealer_id")
      .eq("user_id", current.userId)
      .in("status", ["diajukan", "dikonfirmasi"])
      .order("tanggal", { ascending: true })
      .order("slot", { ascending: true }),
  ]);

  if (unreadRes.error) console.error("[dashboard] notifikasi:", unreadRes.error.message);
  if (recCountRes.error) console.error("[dashboard] rekomendasi:", recCountRes.error.message);
  if (bookingsRes.error) console.error("[dashboard] booking:", bookingsRes.error.message);

  const unread = unreadRes.count ?? 0;
  const recCount = recCountRes.count ?? 0;
  const activeBookings = (bookingsRes.data ?? []) as Array<{
    id: string;
    tanggal: string;
    slot: string;
    status: string;
    model_id: string;
    dealer_id: string;
  }>;
  const today = todayWib();
  const bookingBerikutnya =
    activeBookings.find((b) => b.tanggal >= today) ?? activeBookings[0] ?? null;

  let bookingModel = "Model VinFast";
  let bookingDealer = "Dealer";
  if (bookingBerikutnya) {
    const [modelRes, dealerRes] = await Promise.all([
      supabase
        .from("car_models")
        .select("nama, varian")
        .eq("id", bookingBerikutnya.model_id)
        .maybeSingle(),
      supabase
        .from("dealers")
        .select("nama, kota")
        .eq("id", bookingBerikutnya.dealer_id)
        .maybeSingle(),
    ]);
    if (modelRes.data) {
      const m = modelRes.data as { nama: string; varian: string | null };
      bookingModel = m.varian ? `${m.nama} ${m.varian}` : m.nama;
    }
    if (dealerRes.data) {
      const d = dealerRes.data as { nama: string; kota: string };
      bookingDealer = `${d.nama} · ${d.kota}`;
    }
  }

  const menu: MenuItem[] = [
    {
      nomor: "01",
      href: "/rekomendasi",
      judul: "Rekomendasi Model",
      deskripsi:
        "Hitung maksimal tiga model paling cocok dari budget, jarak harian, penumpang, dan daya listrik rumah.",
      meta: recCount > 0 ? `${recCount} perhitungan tersimpan` : "Skor aturan + penjelasan AI",
      utama: true,
    },
    {
      nomor: "02",
      href: "/chat",
      judul: "Chatbot RAG",
      deskripsi:
        "Tanya harga, jarak tempuh, charging, atau garansi. Jawaban hanya dari dokumen resmi dengan sitasi.",
      meta: "Sumber [S1]–[S5]",
    },
    {
      nomor: "03",
      href: "/simulasi-biaya",
      judul: "Simulasi Biaya",
      deskripsi:
        "Bandingkan perkiraan biaya energi dan servis EV dengan mobil bensin memakai asumsi yang bisa diubah.",
      meta: "EV vs bensin · 5 tahun",
    },
    {
      nomor: "04",
      href: "/booking",
      judul: "Booking Test Drive",
      deskripsi:
        "Pilih dealer, tanggal, dan slot sesuai jam operasional. Status dan riwayat tercatat rapi.",
      meta:
        activeBookings.length > 0
          ? `${activeBookings.length} booking aktif`
          : "Ajukan jadwal test drive",
    },
    {
      nomor: "05",
      href: "/notifikasi",
      judul: "Notifikasi",
      deskripsi:
        "Pembaruan status booking dan pesan terkait dealer tampil di sini secara otomatis.",
      meta: unread > 0 ? `${unread} belum dibaca` : "Semua sudah dibaca",
    },
    {
      nomor: "06",
      href: "/profil",
      judul: "Profil",
      deskripsi: "Perbarui nama dan nomor telepon yang tercatat pada akun calon pembeli Anda.",
      meta: "Data akun",
    },
  ];

  return (
    <>
      <VisitTracker />
      <AppShell role="pembeli" profile={current.profile}>
        <div className="mx-auto max-w-5xl space-y-8">
          {/* Salam + aksi utama */}
          <section className="border-b border-zinc-200 pb-8">
            <p className="vf-eyebrow text-emerald-700">Dashboard pembeli</p>
            <div className="mt-3 flex flex-wrap items-end justify-between gap-5">
              <div>
                <h1 className="font-display text-4xl font-medium uppercase leading-[0.98] tracking-[-0.01em] text-ink sm:text-5xl">
                  Halo, {current.profile.nama}.
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-600">
                  Semua yang Anda butuhkan untuk memilih VinFast dan menjadwalkan test drive ada
                  di satu halaman ini.
                </p>
              </div>
              <Link href="/rekomendasi" className="vf-btn vf-btn-primary shrink-0">
                Mulai rekomendasi <ArrowRight />
              </Link>
            </div>
          </section>

          {/* Ringkasan singkat */}
          <section
            aria-label="Ringkasan aktivitas"
            className="grid gap-px border border-zinc-200 bg-zinc-200 sm:grid-cols-3"
          >
            <div className="bg-paper px-4 py-4">
              <p className="font-display text-3xl font-medium leading-none tabular-nums text-ink">
                {unread}
              </p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Notifikasi belum dibaca
              </p>
            </div>
            <div className="bg-paper px-4 py-4">
              <p className="font-display text-3xl font-medium leading-none tabular-nums text-ink">
                {activeBookings.length}
              </p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Booking test drive aktif
              </p>
            </div>
            <div className="bg-paper px-4 py-4">
              <p className="font-display text-3xl font-medium leading-none tabular-nums text-ink">
                {recCount}
              </p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Perhitungan rekomendasi
              </p>
            </div>
          </section>

          {/* Menu utama */}
          <section aria-labelledby="menu-utama-heading">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2
                id="menu-utama-heading"
                className="font-display text-2xl font-medium uppercase leading-none tracking-[0.02em] text-ink"
              >
                Menu utama
              </h2>
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Pilih layanan
              </span>
            </div>

            <ul className="mt-4 grid gap-px border border-zinc-200 bg-zinc-200 sm:grid-cols-2 lg:grid-cols-3">
              {menu.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={
                      item.utama
                        ? "group flex h-full min-h-[210px] flex-col justify-between bg-ink p-5 text-white transition-colors duration-200 hover:bg-[#151a17] active:scale-[0.995]"
                        : "group flex h-full min-h-[210px] flex-col justify-between bg-white p-5 text-ink transition-colors duration-200 hover:bg-ink hover:text-white active:scale-[0.995]"
                    }
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={
                            item.utama
                              ? "font-display text-xs font-semibold tracking-[0.18em] text-emerald-300"
                              : "font-display text-xs font-semibold tracking-[0.18em] text-emerald-700 group-hover:text-emerald-300"
                          }
                        >
                          {item.nomor}
                        </span>
                        <span
                          className={
                            item.utama
                              ? "h-px flex-1 bg-white/15"
                              : "h-px flex-1 bg-zinc-200 group-hover:bg-white/15"
                          }
                        />
                      </div>
                      <h3 className="mt-5 font-display text-2xl font-medium uppercase leading-none tracking-[0.01em]">
                        {item.judul}
                      </h3>
                      <p
                        className={
                          item.utama
                            ? "mt-3 text-sm leading-6 text-zinc-300"
                            : "mt-3 text-sm leading-6 text-zinc-600 group-hover:text-zinc-300"
                        }
                      >
                        {item.deskripsi}
                      </p>
                    </div>
                    <div
                      className={
                        item.utama
                          ? "mt-5 flex items-center justify-between gap-3 border-t border-white/15 pt-3.5"
                          : "mt-5 flex items-center justify-between gap-3 border-t border-zinc-200 pt-3.5 group-hover:border-white/15"
                      }
                    >
                      <span
                        className={
                          item.utama
                            ? "text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400"
                            : "text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 group-hover:text-zinc-400"
                        }
                      >
                        {item.meta}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {/* Agenda terdekat (jika ada booking aktif) */}
          {bookingBerikutnya ? (
            <section
              aria-labelledby="agenda-heading"
              className="border border-zinc-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="vf-eyebrow text-emerald-700">Agenda terdekat</p>
                  <h2
                    id="agenda-heading"
                    className="mt-2 font-display text-2xl font-medium uppercase leading-none tracking-[0.01em] text-ink"
                  >
                    Test drive {bookingModel}
                  </h2>
                  <p className="mt-2 text-sm text-zinc-600">
                    {formatTanggalPanjang(bookingBerikutnya.tanggal)} · pukul{" "}
                    {formatJamSlot(bookingBerikutnya.slot)} WIB
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">{bookingDealer}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-3">
                  <span
                    className={`rounded-sm px-2.5 py-1 text-xs font-semibold ${
                      isBookingStatus(bookingBerikutnya.status)
                        ? STATUS_BADGE_CLASS[bookingBerikutnya.status]
                        : STATUS_BADGE_CLASS.diajukan
                    }`}
                  >
                    {isBookingStatus(bookingBerikutnya.status)
                      ? STATUS_LABEL[bookingBerikutnya.status]
                      : bookingBerikutnya.status}
                  </span>
                  <Link
                    href={`/booking/${bookingBerikutnya.id}`}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700 transition-colors hover:text-emerald-900"
                  >
                    Lihat detail <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </section>
          ) : null}
        </div>
      </AppShell>
    </>
  );
}
