import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { BookingDetailActions } from "@/components/booking/booking-detail-actions";
import { ProspectReclassifyButton } from "@/components/prospects/prospect-reclassify-button";
import { SalesRequestFollowUpButton } from "@/components/prospects/sales-request-follow-up-button";
import { requireRole } from "@/lib/auth/server";
import {
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  availableActions,
  isBookingStatus,
} from "@/lib/booking/status";
import {
  CONCERN_STATUS_LABEL,
  KATEGORI_LABEL,
  SUMBER_DATA_LABEL,
  TINGKAT_MINAT_BADGE,
  TINGKAT_MINAT_LABEL,
  isKategoriKeraguan,
  isSumberData,
  isTingkatMinat,
} from "@/lib/prospects/rules";
import { createClient } from "@/lib/supabase/server";
import {
  formatDesimal,
  formatJamSlot,
  formatRupiah,
  formatTanggalPanjang,
  formatTanggalWaktu,
} from "@/lib/utils/format";

export const metadata: Metadata = { title: "Detail Prospek — Sales VinFast Cocok" };

type ProfileRow = {
  id: string;
  nama: string;
  email: string | null;
  telepon: string | null;
  created_at: string;
};

type ConcernRow = {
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

type BookingRow = {
  id: string;
  model_id: string;
  tanggal: string;
  slot: string;
  status: string;
  catatan: string | null;
  created_at: string;
  updated_at: string;
};

type HistoryRow = {
  id: string;
  booking_id: string;
  status_lama: string | null;
  status_baru: string;
  created_at: string;
};

type SalesRequestRow = {
  id: string;
  session_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

type ChatSessionRow = {
  id: string;
  judul: string | null;
  created_at: string;
  updated_at: string;
};

type ChatMessageRow = {
  id: string;
  session_id: string;
  role: string;
  isi: string;
  kategori_jawaban: string | null;
  created_at: string;
};

type RecommendationRow = {
  id: string;
  budget: number | string;
  jarak_harian_km: number;
  penumpang: number;
  daya_rumah_va: number;
  status: string;
  created_at: string;
};

type RecommendationItemRow = {
  rank: number;
  skor_total: number | string;
  model_id: string;
  alasan: string | null;
  flags: string[] | null;
  sumber_alasan: string;
};

const uuidSchema = z.string().uuid();

const REQUEST_STATUS_LABEL: Record<string, string> = {
  baru: "Baru",
  ditindaklanjuti: "Ditindaklanjuti",
};

const REQUEST_STATUS_BADGE: Record<string, string> = {
  baru: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  ditindaklanjuti:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
};

function formatConfidence(value: number | string | null): string {
  if (value === null || value === undefined) return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return `${Math.round(num * 100)}%`;
}

export default async function ProspekDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const current = await requireRole(["sales"]);
  const { id } = await params;
  const dealerId = current.profile.dealer_id;

  if (!dealerId || !uuidSchema.safeParse(id).success) {
    return <ProspectNotFound />;
  }

  const supabase = await createClient();
  const [profileRes, bookingsRes, requestsRes, concernRes, sessionsRes, recRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, nama, email, telepon, created_at")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("bookings")
        .select("id, model_id, tanggal, slot, status, catatan, created_at, updated_at")
        .eq("user_id", id)
        .eq("dealer_id", dealerId)
        .eq("consent_followup", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("sales_requests")
        .select("id, session_id, status, created_at, updated_at")
        .eq("user_id", id)
        .eq("dealer_id", dealerId)
        .eq("consent_followup", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("concerns")
        .select(
          "kategori_utama, kategori_lain, tingkat_minat, alasan, confidence, sumber_data, status, model_version, updated_at",
        )
        .eq("user_id", id)
        .maybeSingle(),
      supabase
        .from("chat_sessions")
        .select("id, judul, created_at, updated_at")
        .eq("user_id", id)
        .eq("consent_followup", true)
        .order("updated_at", { ascending: false })
        .limit(10),
      supabase
        .from("recommendations")
        .select("id, budget, jarak_harian_km, penumpang, daya_rumah_va, status, created_at")
        .eq("user_id", id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  if (bookingsRes.error || requestsRes.error) {
    console.error(
      "[prospek-detail] gagal memuat prospek:",
      bookingsRes.error?.message ?? requestsRes.error?.message,
    );
    return (
      <section className="mx-auto max-w-3xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Gagal memuat prospek
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Coba muat ulang halaman beberapa saat lagi.
        </p>
      </section>
    );
  }

  const bookings = (bookingsRes.data ?? []) as unknown as BookingRow[];
  const requests = (requestsRes.data ?? []) as unknown as SalesRequestRow[];

  // Prospek sah = ber-consent dan punya booking ATAU permintaan sales ke dealer ini.
  if (bookings.length === 0 && requests.length === 0) {
    return <ProspectNotFound />;
  }

  const profile = profileRes.data as unknown as ProfileRow | null;
  const concern = concernRes.data as unknown as ConcernRow | null;
  const sessions = (sessionsRes.data ?? []) as unknown as ChatSessionRow[];
  const rec = recRes.data as unknown as RecommendationRow | null;

  if (concernRes.error) console.error("[prospek-detail] concerns:", concernRes.error.message);
  if (sessionsRes.error) console.error("[prospek-detail] chat_sessions:", sessionsRes.error.message);
  if (recRes.error) console.error("[prospek-detail] recommendations:", recRes.error.message);

  // Riwayat status booking (hanya booking dealer sendiri).
  const bookingIds = bookings.map((b) => b.id);
  const sessionIds = sessions.map((s) => s.id);
  const [historyRes, recItemsRes, messagesRes] = await Promise.all([
    bookingIds.length > 0
      ? supabase
          .from("booking_status_history")
          .select("id, booking_id, status_lama, status_baru, created_at")
          .in("booking_id", bookingIds)
          .order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
    rec
      ? supabase
          .from("recommendation_items")
          .select("rank, skor_total, model_id, alasan, flags, sumber_alasan")
          .eq("recommendation_id", rec.id)
          .order("rank", { ascending: true })
      : Promise.resolve({ data: [] }),
    sessionIds.length > 0
      ? supabase
          .from("chat_messages")
          .select("id, session_id, role, isi, kategori_jawaban, created_at")
          .in("session_id", sessionIds)
          .order("created_at", { ascending: true })
          .limit(200)
      : Promise.resolve({ data: [] }),
  ]);

  const histories = (historyRes.data ?? []) as unknown as HistoryRow[];
  const recItems = (recItemsRes.data ?? []) as unknown as RecommendationItemRow[];
  const messages = (messagesRes.data ?? []) as unknown as ChatMessageRow[];

  const historyByBooking = new Map<string, HistoryRow[]>();
  for (const h of histories) {
    const list = historyByBooking.get(h.booking_id) ?? [];
    list.push(h);
    historyByBooking.set(h.booking_id, list);
  }
  const messagesBySession = new Map<string, ChatMessageRow[]>();
  for (const m of messages) {
    const list = messagesBySession.get(m.session_id) ?? [];
    list.push(m);
    messagesBySession.set(m.session_id, list);
  }

  // Nama model untuk booking & item rekomendasi.
  const modelIds = [
    ...new Set([...bookings.map((b) => b.model_id), ...recItems.map((i) => i.model_id)]),
  ];
  const modelMap = new Map<string, string>();
  if (modelIds.length > 0) {
    const { data: modelRows } = await supabase
      .from("car_models")
      .select("id, nama, varian")
      .in("id", modelIds);
    for (const m of (modelRows ?? []) as unknown as Array<{
      id: string;
      nama: string;
      varian: string | null;
    }>) {
      modelMap.set(m.id, m.varian ? `${m.nama} ${m.varian}` : m.nama);
    }
  }

  const sessionTitle = new Map(
    sessions.map((s) => [s.id, s.judul?.trim() ? s.judul : "Sesi chat tanpa judul"]),
  );

  const tingkat = concern && isTingkatMinat(concern.tingkat_minat) ? concern.tingkat_minat : null;
  const kategoriUtama =
    concern && isKategoriKeraguan(concern.kategori_utama) ? concern.kategori_utama : null;
  const kategoriLain = (concern?.kategori_lain ?? []).filter(isKategoriKeraguan);
  const sumberData = (concern?.sumber_data ?? []).filter(isSumberData);
  const belumTerklasifikasi = !concern || concern.status === "gagal";

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <Link
        href="/sales/prospek"
        className="text-sm font-medium text-emerald-700 underline underline-offset-2 hover:text-emerald-800 dark:text-emerald-400"
      >
        ← Kembali ke daftar prospek
      </Link>

      <header className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Prospek dealer Anda · data dummy
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {profile?.nama ?? "Prospek"}
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {[profile?.email, profile?.telepon].filter(Boolean).join(" · ") ||
                "Kontak belum tersedia"}
            </p>
            {profile?.created_at ? (
              <p className="mt-0.5 text-xs text-zinc-500">
                Terdaftar {formatTanggalWaktu(profile.created_at)}
              </p>
            ) : null}
          </div>
          <div className="shrink-0 text-right">
            <span
              className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${
                tingkat
                  ? TINGKAT_MINAT_BADGE[tingkat]
                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              }`}
            >
              {tingkat ? `Minat ${TINGKAT_MINAT_LABEL[tingkat]}` : "Belum terklasifikasi"}
            </span>
            <p className="mt-1 text-[11px] text-zinc-500">
              Consent follow-up tercatat
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Kategori keraguan & tingkat minat */}
        <section
          aria-labelledby="keraguan-heading"
          className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2
            id="keraguan-heading"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Kategori keraguan & tingkat minat
          </h2>

          {belumTerklasifikasi ? (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
              <p className="font-semibold">Belum terklasifikasi</p>
              <p className="mt-1">
                {concern?.alasan ?? "Klasifikasi otomatis belum tersedia untuk prospek ini."}
              </p>
              <p className="mt-1 text-xs">
                Tingkat minat di bawah tetap dihitung aturan kode
                {concern?.model_version ? ` · model: ${concern.model_version}` : ""}.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {kategoriUtama ? (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Utama: {KATEGORI_LABEL[kategoriUtama]}
                  </span>
                ) : null}
                {kategoriLain.map((k) => (
                  <span
                    key={k}
                    className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    {KATEGORI_LABEL[k]}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                {concern?.alasan}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-zinc-500">Status</dt>
                  <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                    {CONCERN_STATUS_LABEL.terklasifikasi}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Confidence</dt>
                  <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                    {formatConfidence(concern?.confidence ?? null)}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Model versi</dt>
                  <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                    {concern?.model_version ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-zinc-500">Diperbarui</dt>
                  <dd className="font-medium text-zinc-800 dark:text-zinc-200">
                    {formatTanggalWaktu(concern?.updated_at)}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-zinc-500">Sumber data</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {sumberData.length > 0 ? (
                      sumberData.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        >
                          {SUMBER_DATA_LABEL[s]}
                        </span>
                      ))
                    ) : (
                      <span className="text-zinc-500">—</span>
                    )}
                  </dd>
                </div>
              </dl>
            </>
          )}

          <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-5 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
            <p className="font-semibold text-zinc-800 dark:text-zinc-200">
              Tingkat minat: {tingkat ? TINGKAT_MINAT_LABEL[tingkat] : "Belum tersedia"}
            </p>
            <p className="mt-1">
              Dihitung aturan kode (bukan LLM): <strong>tinggi</strong> bila ada booking
              diajukan/dikonfirmasi/selesai; <strong>sedang</strong> bila tidak tinggi dan ada
              permintaan dihubungi sales; <strong>rendah</strong> selain itu. Rekomendasi dan chat
              tidak memengaruhi minat.
            </p>
          </div>

          <div className="mt-4">
            <ProspectReclassifyButton prospectId={id} />
            <p className="mt-1 text-[11px] text-zinc-500">
              Klasifikasi ulang memakai LLM untuk kategori &amp; alasan; tingkat minat tetap
              dihitung aturan kode.
            </p>
          </div>
        </section>

        {/* Kebutuhan & rekomendasi terakhir */}
        <section
          aria-labelledby="rekomendasi-heading"
          className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2
            id="rekomendasi-heading"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Kebutuhan &amp; rekomendasi terakhir
          </h2>
          {!rec ? (
            <p className="mt-3 text-sm text-zinc-500">
              Prospek belum pernah menggunakan fitur rekomendasi model.
            </p>
          ) : (
            <>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-lg bg-zinc-50 p-2.5 dark:bg-zinc-950/60">
                  <dt className="text-xs text-zinc-500">Budget</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                    {formatRupiah(Number(rec.budget))}
                  </dd>
                </div>
                <div className="rounded-lg bg-zinc-50 p-2.5 dark:bg-zinc-950/60">
                  <dt className="text-xs text-zinc-500">Jarak harian</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                    {rec.jarak_harian_km} km/hari
                  </dd>
                </div>
                <div className="rounded-lg bg-zinc-50 p-2.5 dark:bg-zinc-950/60">
                  <dt className="text-xs text-zinc-500">Penumpang</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                    {rec.penumpang} orang
                  </dd>
                </div>
                <div className="rounded-lg bg-zinc-50 p-2.5 dark:bg-zinc-950/60">
                  <dt className="text-xs text-zinc-500">Daya listrik rumah</dt>
                  <dd className="font-medium text-zinc-900 dark:text-zinc-100">
                    {Number(rec.daya_rumah_va).toLocaleString("id-ID")} VA
                  </dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-zinc-500">
                Status: {rec.status === "ok" ? "Model ditemukan" : "Tidak ada model sesuai budget"} ·
                dibuat {formatTanggalWaktu(rec.created_at)}
              </p>
              {recItems.length > 0 ? (
                <ol className="mt-3 space-y-2.5">
                  {recItems.map((item) => (
                    <li
                      key={`${rec.id}-${item.rank}`}
                      className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          #{item.rank} {modelMap.get(item.model_id) ?? "Model VinFast"}
                        </p>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Skor {formatDesimal(Number(item.skor_total), 2)}
                        </span>
                      </div>
                      {item.flags && item.flags.length > 0 ? (
                        <ul className="mt-1.5 flex flex-wrap gap-1">
                          {item.flags.map((f) => (
                            <li
                              key={f}
                              className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            >
                              {f}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {item.alasan ? (
                        <p className="mt-1.5 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
                          {item.alasan}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-zinc-500">
                  Tidak ada model yang direkomendasikan pada perhitungan ini.
                </p>
              )}
            </>
          )}
        </section>
      </div>

      {/* Riwayat booking */}
      <section
        aria-labelledby="booking-heading"
        className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2
            id="booking-heading"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Riwayat booking di dealer Anda
          </h2>
          <span className="text-xs text-zinc-500">{bookings.length} booking</span>
        </div>
        {bookings.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">
            Prospek belum memiliki booking test drive di dealer Anda.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {bookings.map((b) => {
              const status = isBookingStatus(b.status) ? b.status : "diajukan";
              const actions = availableActions({
                status,
                role: "sales",
                adalahPemilik: false,
                salesDealerTerkait: true,
              });
              const history = historyByBooking.get(b.id) ?? [];
              return (
                <li
                  key={b.id}
                  className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {modelMap.get(b.model_id) ?? "Model VinFast"}
                      </p>
                      <p className="mt-0.5 text-sm text-zinc-700 dark:text-zinc-300">
                        {formatTanggalPanjang(b.tanggal)} · pukul {formatJamSlot(b.slot)} WIB
                      </p>
                      {b.catatan?.trim() ? (
                        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                          Catatan: {b.catatan}
                        </p>
                      ) : null}
                      <p className="mt-1 text-[11px] text-zinc-500">
                        Dibuat {formatTanggalWaktu(b.created_at)} · diperbarui{" "}
                        {formatTanggalWaktu(b.updated_at)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_CLASS[status]}`}
                    >
                      {STATUS_LABEL[status]}
                    </span>
                  </div>

                  {history.length > 0 ? (
                    <p className="mt-2 text-xs leading-5 text-zinc-500">
                      Riwayat:{" "}
                      {history
                        .map((h) => {
                          const from =
                            h.status_lama && isBookingStatus(h.status_lama)
                              ? `${STATUS_LABEL[h.status_lama]} → `
                              : "Dibuat → ";
                          const to = isBookingStatus(h.status_baru)
                            ? STATUS_LABEL[h.status_baru]
                            : h.status_baru;
                          return `${from}${to} (${formatTanggalWaktu(h.created_at)})`;
                        })
                        .join(" · ")}
                    </p>
                  ) : null}

                  <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                    {actions.length > 0 ? (
                      <BookingDetailActions bookingId={b.id} actions={actions} />
                    ) : (
                      <p className="text-xs text-zinc-500">
                        Status {STATUS_LABEL[status]} bersifat final.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Permintaan dihubungi sales */}
      <section
        aria-labelledby="permintaan-heading"
        className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2
          id="permintaan-heading"
          className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Permintaan &ldquo;Minta dihubungi sales&rdquo;
        </h2>
        {requests.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">
            Tidak ada permintaan dihubungi sales ke dealer Anda.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {requests.map((r) => {
              const label = REQUEST_STATUS_LABEL[r.status] ?? r.status;
              const badge =
                REQUEST_STATUS_BADGE[r.status] ??
                "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
              const followedUp = r.status === "ditindaklanjuti";
              return (
                <li
                  key={r.id}
                  className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {r.session_id
                          ? `Sesi chat terkait: ${sessionTitle.get(r.session_id) ?? r.session_id}`
                          : "Tanpa sesi chat terkait"}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        Diminta {formatTanggalWaktu(r.created_at)}
                        {followedUp ? ` · ditindaklanjuti ${formatTanggalWaktu(r.updated_at)}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge}`}
                    >
                      {label}
                    </span>
                  </div>
                  <div className="mt-3">
                    <SalesRequestFollowUpButton requestId={r.id} alreadyFollowedUp={followedUp} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Riwayat chat ber-consent */}
      <section
        aria-labelledby="chat-heading"
        className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2
            id="chat-heading"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Riwayat chat ber-consent
          </h2>
          <span className="text-xs text-zinc-500">{sessions.length} sesi terbaru</span>
        </div>
        <p className="mt-1 text-xs leading-5 text-zinc-500">
          Hanya sesi chat dengan persetujuan follow-up (consent) yang ditampilkan. Chat tanpa
          consent tidak pernah diringkas atau ditampilkan untuk sales.
        </p>
        {sessions.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">
            Belum ada riwayat chat ber-consent dari prospek ini.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {sessions.map((s, index) => {
              const msgs = messagesBySession.get(s.id) ?? [];
              return (
                <details
                  key={s.id}
                  open={index === 0}
                  className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <summary className="cursor-pointer text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    {s.judul?.trim() ? s.judul : "Sesi chat tanpa judul"}
                    <span className="ml-2 text-xs font-normal text-zinc-500">
                      {formatTanggalWaktu(s.updated_at)} · {msgs.length} pesan
                    </span>
                  </summary>
                  {msgs.length === 0 ? (
                    <p className="mt-2 text-xs text-zinc-500">Sesi belum memiliki pesan.</p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {msgs.map((m) => (
                        <li
                          key={m.id}
                          className={
                            m.role === "user"
                              ? "rounded-lg bg-emerald-50 px-3 py-2 text-sm leading-6 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100"
                              : "rounded-lg bg-zinc-100 px-3 py-2 text-sm leading-6 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
                          }
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-70">
                            {m.role === "user" ? "Pembeli" : "Asisten AI"}
                            {m.kategori_jawaban ? ` · ${m.kategori_jawaban}` : ""} ·{" "}
                            {formatTanggalWaktu(m.created_at)}
                          </p>
                          <p className="mt-0.5 whitespace-pre-wrap">{m.isi}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </details>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}

function ProspectNotFound() {
  return (
    <section className="mx-auto max-w-2xl space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
        Prospek tidak ditemukan
      </h1>
      <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Prospek ini tidak ada, tidak ber-consent, atau bukan prospek dealer Anda.
      </p>
      <Link
        href="/sales/prospek"
        className="inline-block rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
      >
        Kembali ke daftar prospek
      </Link>
    </section>
  );
}
