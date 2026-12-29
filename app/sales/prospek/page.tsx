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

export default async function ProspekPage() {
  const current = await requireRole(["sales"]);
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

  const countByTingkat = (tingkat: TingkatMinat | null) =>
    rows.filter((r) => r.tingkat === tingkat).length;

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <div>
        <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
          Halaman sales dealer
        </p>
        <h1 className="mt-3 font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink dark:text-zinc-100 sm:text-4xl">
          Daftar prospek
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Hanya prospek ber-consent yang terhubung ke dealer Anda melalui booking test drive atau
          permintaan &ldquo;Minta dihubungi sales&rdquo; yang ditampilkan. Prospek diurutkan dari
          tingkat minat tertinggi lalu aktivitas terbaru. Kategori keraguan dikelompokkan AI,
          sedangkan tingkat minat dihitung aturan kode.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-zinc-100 px-3 py-1 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          Total {rows.length} prospek
        </span>
        <span className={`rounded-full px-3 py-1 font-semibold ${TINGKAT_MINAT_BADGE.tinggi}`}>
          Tinggi {countByTingkat("tinggi")}
        </span>
        <span className={`rounded-full px-3 py-1 font-semibold ${TINGKAT_MINAT_BADGE.sedang}`}>
          Sedang {countByTingkat("sedang")}
        </span>
        <span className={`rounded-full px-3 py-1 font-semibold ${TINGKAT_MINAT_BADGE.rendah}`}>
          Rendah {countByTingkat("rendah")}
        </span>
        {countByTingkat(null) > 0 ? (
          <span className="rounded-full border border-dashed border-amber-400 px-3 py-1 font-medium text-amber-800 dark:text-amber-300">
            Belum terklasifikasi {countByTingkat(null)}
          </span>
        ) : null}
      </div>

      {loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          Gagal memuat data prospek. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
          Belum ada prospek ber-consent untuk dealer Anda. Prospek muncul setelah pembeli membuat
          booking test drive atau meminta dihubungi sales ke dealer Anda.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const concern = row.concern;
            const gagal = !concern || concern.status === "gagal";
            return (
              <li
                key={row.userId}
                className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        {row.nama}
                      </h2>
                      {row.tingkat ? (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${TINGKAT_MINAT_BADGE[row.tingkat]}`}
                        >
                          Minat {TINGKAT_MINAT_LABEL[row.tingkat]}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                          Belum terklasifikasi
                        </span>
                      )}
                      {concern?.status === "gagal" ? (
                        <span className="rounded-full border border-amber-300 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-800 dark:text-amber-300">
                          Kategori fallback
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-1 text-xs text-zinc-500">
                      {[row.email, row.telepon].filter(Boolean).join(" · ") || "Kontak belum tersedia"}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {row.kategoriUtama ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Utama: {KATEGORI_LABEL[row.kategoriUtama]}
                        </span>
                      ) : null}
                      {row.kategoriLain.map((k) => (
                        <span
                          key={k}
                          className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        >
                          {KATEGORI_LABEL[k]}
                        </span>
                      ))}
                    </div>

                    {concern?.alasan ? (
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                        {concern.alasan}
                      </p>
                    ) : (
                      <p className="mt-2 text-sm text-zinc-500">
                        {CONCERN_STATUS_LABEL.gagal} — jalankan klasifikasi ulang dari halaman
                        detail.
                      </p>
                    )}

                    <p className="mt-2 text-xs text-zinc-500">
                      Booking: {row.bookingCount} (aktif {row.activeBookingCount}) · Permintaan
                      sales: {row.requestCount} · Aktivitas terakhir{" "}
                      {formatTanggalWaktu(row.latestActivity)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Link
                      href={`/sales/prospek/${row.userId}`}
                      className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
                    >
                      Lihat detail
                    </Link>
                    {gagal ? (
                      <span className="text-[11px] text-amber-700 dark:text-amber-400">
                        {CONCERN_STATUS_LABEL.gagal}
                      </span>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
