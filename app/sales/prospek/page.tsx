import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/server";
import {
  CONCERN_STATUS_LABEL,
  KATEGORI_LABEL,
  TINGKAT_MINAT_BADGE,
  TINGKAT_MINAT_LABEL,
  prioritasTingkatMinat,
  isKategoriKeraguan,
  isSumberData,
  isTingkatMinat,
  type KategoriKeraguan,
  type SumberData,
  type TingkatMinat,
} from "@/lib/prospects/rules";
import { createClient } from "@/lib/supabase/server";
import { formatTanggalWaktu } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Prospek — Sales VinFast Cocok" };

type BookingSignal = {
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type RequestSignal = {
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
};

type ConcernRow = {
  user_id: string;
  kategori_utama: string;
  kategori_lain: string[];
  tingkat_minat: string;
  alasan: string | null;
  confidence: number | string | null;
  sumber_data: string[];
  status: string;
  model_version: string | null;
  updated_at: string;
};

type ProspectRow = {
  userId: string;
  nama: string;
  email: string | null;
  telepon: string | null;
  bookingCount: number;
  activeBookingCount: number;
  requestCount: number;
  latestActivity: string;
  concern: ConcernRow | null;
  tingkat: TingkatMinat | null;
  kategoriUtama: KategoriKeraguan | null;
  kategoriLain: KategoriKeraguan[];
  sumberData: SumberData[];
};

function latestIso(a: string, b: string): string {
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
}

function aksiBerikutnya(row: ProspectRow): string {
  return row.activeBookingCount > 0
    ? "Konfirmasi booking"
    : row.requestCount > 0
      ? "Tindak lanjuti permintaan"
      : "Tindak lanjuti prospek";
}

export default async function ProspekPage({
  searchParams,
}: {
  searchParams: Promise<{ minat?: string }>;
}) {
  const current = await requireRole(["sales"]);
  const { minat: minatParam } = await searchParams;
  const dealerId = current.profile.dealer_id;

  if (!dealerId) {
    return (
      <section className="mx-auto max-w-4xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Daftar prospek
        </h1>
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          Akun sales ini belum terhubung ke dealer mana pun sehingga belum ada prospek yang dapat
          ditampilkan. Hubungi admin untuk mengatur dealer akun.
        </p>
      </section>
    );
  }

  const supabase = await createClient();
  const [bookingsRes, requestsRes] = await Promise.all([
    supabase
      .from("bookings")
      .select("user_id, status, created_at, updated_at")
      .eq("dealer_id", dealerId)
      .eq("consent_followup", true),
    supabase
      .from("sales_requests")
      .select("user_id, status, created_at, updated_at")
      .eq("dealer_id", dealerId)
      .eq("consent_followup", true),
  ]);

  const loadError = bookingsRes.error ?? requestsRes.error;
  const bookings = (bookingsRes.data ?? []) as unknown as BookingSignal[];
  const requests = (requestsRes.data ?? []) as unknown as RequestSignal[];

  // Prospek = pengguna ber-consent yang punya booking ATAU sales_requests ke dealer ini.
  const aggregate = new Map<
    string,
    {
      bookingCount: number;
      activeBookingCount: number;
      requestCount: number;
      latestActivity: string;
    }
  >();

  for (const b of bookings) {
    const entry = aggregate.get(b.user_id) ?? {
      bookingCount: 0,
      activeBookingCount: 0,
      requestCount: 0,
      latestActivity: b.created_at,
    };
    entry.bookingCount += 1;
    if (b.status === "diajukan" || b.status === "dikonfirmasi") entry.activeBookingCount += 1;
    entry.latestActivity = latestIso(entry.latestActivity, latestIso(b.created_at, b.updated_at));
    aggregate.set(b.user_id, entry);
  }
  for (const r of requests) {
    const entry = aggregate.get(r.user_id) ?? {
      bookingCount: 0,
      activeBookingCount: 0,
      requestCount: 0,
      latestActivity: r.created_at,
    };
    entry.requestCount += 1;
    entry.latestActivity = latestIso(entry.latestActivity, latestIso(r.created_at, r.updated_at));
    aggregate.set(r.user_id, entry);
  }

  const userIds = [...aggregate.keys()];
  const profileMap = new Map<
    string,
    { nama: string; email: string | null; telepon: string | null }
  >();
  const concernMap = new Map<string, ConcernRow>();

  if (userIds.length > 0) {
    const [profilesRes, concernsRes] = await Promise.all([
      supabase.from("profiles").select("id, nama, email, telepon").in("id", userIds),
      supabase
        .from("concerns")
        .select(
          "user_id, kategori_utama, kategori_lain, tingkat_minat, alasan, confidence, sumber_data, status, model_version, updated_at",
        )
        .in("user_id", userIds),
    ]);
    if (profilesRes.error || concernsRes.error) {
      console.error(
        "[prospek] gagal memuat profil/concerns:",
        profilesRes.error?.message ?? concernsRes.error?.message,
      );
    }
    for (const p of (profilesRes.data ?? []) as unknown as Array<{
      id: string;
      nama: string;
      email: string | null;
      telepon: string | null;
    }>) {
      profileMap.set(p.id, { nama: p.nama, email: p.email, telepon: p.telepon });
    }
    for (const c of (concernsRes.data ?? []) as unknown as ConcernRow[]) {
      concernMap.set(c.user_id, c);
    }
  }

  const rows: ProspectRow[] = userIds.map((userId) => {
    const agg = aggregate.get(userId)!;
    const profile = profileMap.get(userId);
    const concern = concernMap.get(userId) ?? null;
    const tingkat =
      concern && isTingkatMinat(concern.tingkat_minat) ? concern.tingkat_minat : null;
    const kategoriUtama =
      concern && isKategoriKeraguan(concern.kategori_utama) ? concern.kategori_utama : null;
    const kategoriLain = (concern?.kategori_lain ?? []).filter(isKategoriKeraguan);
    const sumberData = (concern?.sumber_data ?? []).filter(isSumberData);
    return {
      userId,
      nama: profile?.nama ?? "Prospek",
      email: profile?.email ?? null,
      telepon: profile?.telepon ?? null,
      bookingCount: agg.bookingCount,
      activeBookingCount: agg.activeBookingCount,
      requestCount: agg.requestCount,
      latestActivity: agg.latestActivity,
      concern,
      tingkat,
      kategoriUtama,
      kategoriLain,
      sumberData,
    };
  });

  // Urut: tingkat minat (tinggi → sedang → rendah → belum terklasifikasi), lalu aktivitas terbaru.
  rows.sort((a, b) => {
    const rank = prioritasTingkatMinat(a.tingkat) - prioritasTingkatMinat(b.tingkat);
    if (rank !== 0) return rank;
    const timeDiff = new Date(b.latestActivity).getTime() - new Date(a.latestActivity).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.nama.localeCompare(b.nama, "id");
  });

  const filterMinat: TingkatMinat | "semua" =
    minatParam === "tinggi" || minatParam === "sedang" || minatParam === "rendah"
      ? minatParam
      : "semua";
  const filteredRows =
    filterMinat === "semua" ? rows : rows.filter((r) => r.tingkat === filterMinat);
  const countByTingkat = (tingkat: TingkatMinat | null) =>
    rows.filter((r) => r.tingkat === tingkat).length;
  const tabs: Array<{ value: TingkatMinat | "semua"; label: string }> = [
    { value: "semua", label: "Semua" },
    { value: "tinggi", label: "Tinggi" },
    { value: "sedang", label: "Sedang" },
    { value: "rendah", label: "Rendah" },
  ];

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Daftar prospek</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Prospek ber-consent yang terhubung ke dealer Anda, diurutkan dari minat tertinggi.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="navigation" aria-label="Filter tingkat minat">
        {tabs.map((tab) => {
          const active = filterMinat === tab.value;
          const jumlah =
            tab.value === "semua" ? rows.length : countByTingkat(tab.value);
          return (
            <Link
              key={tab.value}
              href={tab.value === "semua" ? "/sales/prospek" : `/sales/prospek?minat=${tab.value}`}
              aria-current={active ? "page" : undefined}
              className={
                active
                  ? "inline-flex min-h-[44px] items-center rounded-lg bg-blue-700 px-3.5 text-sm font-semibold text-white"
                  : "inline-flex min-h-[44px] items-center rounded-lg border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
              }
            >
              {tab.label} <span className="ml-1.5 tabular-nums opacity-80">{jumlah}</span>
            </Link>
          );
        })}
      </div>

      {loadError ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Gagal memuat data prospek. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : filteredRows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-8 text-center text-sm text-zinc-500">
          {rows.length === 0
            ? "Belum ada prospek ber-consent untuk dealer Anda."
            : "Tidak ada prospek dengan tingkat minat ini."}
        </p>
      ) : (
        <>
        {/* Mobile: kartu prospek agar semua informasi & aksi terbaca tanpa geser tabel */}
        <ul className="space-y-2.5 md:hidden">
          {filteredRows.map((row) => {
            const concern = row.concern;
            const gagal = !concern || concern.status === "gagal";
            return (
              <li key={row.userId} className="rounded-xl border border-zinc-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/sales/prospek/${row.userId}`}
                      className="font-semibold text-ink underline-offset-2 hover:text-blue-700 hover:underline"
                    >
                      {row.nama}
                    </Link>
                    <p className="mt-0.5 break-words text-xs leading-5 text-zinc-500">
                      {[row.email, row.telepon].filter(Boolean).join(" · ") || "Kontak belum tersedia"}
                    </p>
                  </div>
                  {row.tingkat ? (
                    <span
                      className={`inline-block shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${TINGKAT_MINAT_BADGE[row.tingkat]}`}
                    >
                      {TINGKAT_MINAT_LABEL[row.tingkat]}
                    </span>
                  ) : (
                    <span className="inline-block shrink-0 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                      Belum terklasifikasi
                    </span>
                  )}
                </div>

                <div className="mt-3 rounded-lg bg-zinc-50 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Keraguan utama
                  </p>
                  <p className="mt-1 text-sm font-medium text-ink">
                    {row.kategoriUtama ? KATEGORI_LABEL[row.kategoriUtama] : "Belum terklasifikasi"}
                  </p>
                  {concern?.status === "gagal" ? (
                    <p className="mt-0.5 text-xs text-amber-700">Kategori fallback</p>
                  ) : null}
                  {row.kategoriLain.length > 0 ? (
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {row.kategoriLain.map((k) => KATEGORI_LABEL[k]).join(", ")}
                    </p>
                  ) : null}
                  {concern?.alasan ? (
                    <p className="mt-1.5 text-xs leading-5 text-zinc-600">{concern.alasan}</p>
                  ) : gagal ? (
                    <p className="mt-1 text-xs text-zinc-500">{CONCERN_STATUS_LABEL.gagal}</p>
                  ) : null}
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-100 pt-3">
                  <div className="min-w-0 text-xs text-zinc-500">
                    <p>
                      Booking {row.bookingCount} · Permintaan {row.requestCount}
                    </p>
                    <p className="mt-0.5">{formatTanggalWaktu(row.latestActivity)}</p>
                  </div>
                  <Link
                    href={`/sales/prospek/${row.userId}`}
                    className="vf-btn vf-btn-primary !min-h-10 shrink-0 !px-3 !py-2 text-sm"
                  >
                    {aksiBerikutnya(row)}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Desktop: tabel */}
        <div className="hidden overflow-x-auto rounded-xl border border-zinc-200 bg-white md:block">
          <table className="vf-table">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Keraguan utama</th>
                <th>Minat</th>
                <th>Aktivitas terakhir</th>
                <th>Aksi berikutnya</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => {
                const concern = row.concern;
                const gagal = !concern || concern.status === "gagal";
                const nextAction = aksiBerikutnya(row);
                return (
                  <tr key={row.userId}>
                    <td>
                      <Link
                        href={`/sales/prospek/${row.userId}`}
                        className="font-medium text-ink underline-offset-2 hover:text-blue-700 hover:underline"
                      >
                        {row.nama}
                      </Link>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {[row.email, row.telepon].filter(Boolean).join(" · ") || "Kontak belum tersedia"}
                      </p>
                    </td>
                    <td>
                      {row.kategoriUtama ? (
                        <span className="font-medium text-ink">
                          {KATEGORI_LABEL[row.kategoriUtama]}
                        </span>
                      ) : (
                        <span className="text-zinc-500">Belum terklasifikasi</span>
                      )}
                      {concern?.status === "gagal" ? (
                        <span className="block text-xs text-amber-700">Kategori fallback</span>
                      ) : null}
                      {row.kategoriLain.length > 0 ? (
                        <span className="mt-0.5 block text-xs text-zinc-500">
                          {row.kategoriLain.map((k) => KATEGORI_LABEL[k]).join(", ")}
                        </span>
                      ) : null}
                      {concern?.alasan ? (
                        <span className="mt-1 block max-w-sm text-xs leading-5 text-zinc-600">
                          {concern.alasan}
                        </span>
                      ) : gagal ? (
                        <span className="mt-1 block text-xs text-zinc-500">
                          {CONCERN_STATUS_LABEL.gagal}
                        </span>
                      ) : null}
                    </td>
                    <td>
                      {row.tingkat ? (
                        <span
                          className={`inline-block whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${TINGKAT_MINAT_BADGE[row.tingkat]}`}
                        >
                          {TINGKAT_MINAT_LABEL[row.tingkat]}
                        </span>
                      ) : (
                        <span className="inline-block rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                          Belum terklasifikasi
                        </span>
                      )}
                      <span className="mt-1 block text-xs text-zinc-500">
                        Booking {row.bookingCount} · Permintaan {row.requestCount}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-xs text-zinc-600">
                      {formatTanggalWaktu(row.latestActivity)}
                    </td>
                    <td>
                      <Link
                        href={`/sales/prospek/${row.userId}`}
                        className="vf-btn vf-btn-outline !min-h-11 whitespace-nowrap !px-3 !py-2 text-sm"
                      >
                        {nextAction}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </section>
  );
}