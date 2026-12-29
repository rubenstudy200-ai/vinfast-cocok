import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/server";
import {
  PERIODE_OPTIONS,
  hitungDistribusiKategori,
  hitungFunnel,
  parsePeriode,
  pasangkanPertanyaanChat,
  periodeSinceIso,
  urutkanModelTerpopuler,
  type ChatAssistantRow,
  type ChatUserRow,
  type ConcernUntukDistribusi,
  type PeriodeHari,
} from "@/lib/admin/dashboard";
import {
  KATEGORI_KERAGUAN,
  KATEGORI_LABEL,
  TINGKAT_MINAT_BADGE,
  TINGKAT_MINAT_LABEL,
  type KategoriKeraguan,
  type TingkatMinat,
} from "@/lib/prospects/rules";
import { BOOKING_STATUSES, STATUS_LABEL, isBookingStatus, type BookingStatus } from "@/lib/booking/status";
import { createClient } from "@/lib/supabase/server";
import { formatTanggalWaktu } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Dashboard Admin — VinFast Cocok" };

type EventRow = { name: string; anon_id: string | null; created_at: string };
type RecRow = { id: string; status: string; created_at: string };
type BookingRow = { id: string; status: string; model_id: string; created_at: string };
type RequestRow = { id: string; dealer_id: string; status: string; created_at: string };
type DealerRow = { id: string; nama: string };
type ModelRow = { id: string; nama: string; varian: string | null };

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs leading-5 text-zinc-500">{hint}</p> : null}
    </div>
  );
}

function namaModel(model: ModelRow | undefined): string {
  if (!model) return "Model tidak tersedia";
  return model.varian ? `${model.nama} ${model.varian}` : model.nama;
}

const TINGKAT_BAR_COLOR: Record<TingkatMinat, string> = {
  tinggi: "bg-emerald-600",
  sedang: "bg-amber-500",
  rendah: "bg-zinc-400 dark:bg-zinc-600",
};

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  const current = await requireRole(["admin"]);
  const { periode: periodeParam } = await searchParams;
  const periode: PeriodeHari = parsePeriode(periodeParam);
  const since = periodeSinceIso(periode);

  const supabase = await createClient();
  const [
    eventsRes,
    totalUsersRes,
    newUsersRes,
    recsRes,
    sessionsRes,
    bookingsRes,
    requestsRes,
    concernsRes,
    dealersRes,
    modelsRes,
    assistantsRes,
  ] = await Promise.all([
    supabase.from("events").select("name, anon_id, created_at").gte("created_at", since),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since),
    supabase
      .from("recommendations")
      .select("id, status, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("chat_sessions")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since),
    supabase
      .from("bookings")
      .select("id, status, model_id, created_at")
      .gte("created_at", since)
      .limit(1000),
    supabase
      .from("sales_requests")
      .select("id, dealer_id, status, created_at")
      .gte("created_at", since)
      .limit(1000),
    supabase
      .from("concerns")
      .select("kategori_utama, kategori_lain, tingkat_minat, updated_at")
      .gte("updated_at", since)
      .limit(1000),
    supabase.from("dealers").select("id, nama").order("nama"),
    supabase.from("car_models").select("id, nama, varian"),
    supabase
      .from("chat_messages")
      .select("id, session_id, isi, kategori_jawaban, created_at")
      .eq("role", "assistant")
      .in("kategori_jawaban", ["tidak_tahu", "ditolak"])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const errors: string[] = [];
  const check = (name: string, err: { message: string } | null) => {
    if (err) {
      console.error(`[admin-dashboard] gagal memuat ${name}:`, err.message);
      errors.push(name);
    }
  };
  check("events", eventsRes.error);
  check("profiles", totalUsersRes.error ?? newUsersRes.error);
  check("recommendations", recsRes.error);
  check("chat_sessions", sessionsRes.error);
  check("bookings", bookingsRes.error);
  check("sales_requests", requestsRes.error);
  check("concerns", concernsRes.error);
  check("dealers", dealersRes.error);
  check("car_models", modelsRes.error);
  check("chat_messages", assistantsRes.error);

  const events = (eventsRes.data ?? []) as unknown as EventRow[];
  const recs = (recsRes.data ?? []) as unknown as RecRow[];
  const bookings = (bookingsRes.data ?? []) as unknown as BookingRow[];
  const requests = (requestsRes.data ?? []) as unknown as RequestRow[];
  const concerns = (concernsRes.data ?? []) as unknown as ConcernUntukDistribusi[];
  const dealers = (dealersRes.data ?? []) as unknown as DealerRow[];
  const models = (modelsRes.data ?? []) as unknown as ModelRow[];
  const assistants = (assistantsRes.data ?? []) as unknown as ChatAssistantRow[];

  // Item rekomendasi rank 1 untuk model paling diminati.
  const recIds = recs.map((r) => r.id).slice(0, 500);
  let rank1ModelIds: string[] = [];
  if (recIds.length > 0) {
    const { data: itemsData, error: itemsError } = await supabase
      .from("recommendation_items")
      .select("model_id")
      .in("recommendation_id", recIds)
      .eq("rank", 1);
    if (itemsError) {
      console.error("[admin-dashboard] gagal memuat recommendation_items:", itemsError.message);
      errors.push("recommendation_items");
    } else {
      rank1ModelIds = ((itemsData ?? []) as unknown as Array<{ model_id: string }>).map(
        (i) => i.model_id,
      );
    }
  }

  // Pertanyaan pengguna terkait jawaban tidak_tahu/ditolak.
  const sessionIds = [...new Set(assistants.map((a) => a.session_id))];
  let userMessages: ChatUserRow[] = [];
  if (sessionIds.length > 0) {
    const { data: msgData, error: msgError } = await supabase
      .from("chat_messages")
      .select("id, session_id, isi, created_at")
      .in("session_id", sessionIds)
      .eq("role", "user")
      .order("created_at", { ascending: true })
      .limit(1000);
    if (msgError) {
      console.error("[admin-dashboard] gagal memuat pesan pengguna:", msgError.message);
      errors.push("pesan pengguna");
    } else {
      userMessages = (msgData ?? []) as unknown as ChatUserRow[];
    }
  }

  const pageViews = events.filter((e) => e.name === "page_view");
  const funnel = hitungFunnel({
    pageViewAnonIds: pageViews.map((e) => e.anon_id),
    rekomendasiSelesai: events.filter((e) => e.name === "recommendation_completed").length,
    bookingDibuat: events.filter((e) => e.name === "booking_created").length,
  });

  const bookingByStatus: Record<BookingStatus, number> = {
    diajukan: 0,
    dikonfirmasi: 0,
    selesai: 0,
    batal: 0,
  };
  for (const b of bookings) {
    if (isBookingStatus(b.status)) bookingByStatus[b.status] += 1;
  }

  const dealerNameMap = new Map(dealers.map((d) => [d.id, d.nama]));
  const modelMap = new Map(models.map((m) => [m.id, m]));
  const requestsByDealer = new Map<string, { total: number; baru: number }>();
  for (const r of requests) {
    const agg = requestsByDealer.get(r.dealer_id) ?? { total: 0, baru: 0 };
    agg.total += 1;
    if (r.status === "baru") agg.baru += 1;
    requestsByDealer.set(r.dealer_id, agg);
  }
  const dealerRequestRows = [...requestsByDealer.entries()]
    .map(([dealerId, agg]) => ({
      dealerId,
      nama: dealerNameMap.get(dealerId) ?? "Dealer tidak tersedia",
      ...agg,
    }))
    .sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, "id"));
  const maxDealerReq = Math.max(1, ...dealerRequestRows.map((d) => d.total));

  const distribusi = hitungDistribusiKategori(concerns);
  const maxKategori = Math.max(1, ...KATEGORI_KERAGUAN.map((k) => distribusi[k].total));
  const totalConcern = concerns.length;

  const topRecModels = urutkanModelTerpopuler(rank1ModelIds);
  const topBookingModels = urutkanModelTerpopuler(bookings.map((b) => b.model_id));
  const maxTopRec = Math.max(1, ...topRecModels.map((m) => m.jumlah));
  const maxTopBooking = Math.max(1, ...topBookingModels.map((m) => m.jumlah));

  const pertanyaanTidakTahu = pasangkanPertanyaanChat(assistants, userMessages);
  const recOkCount = recs.filter((r) => r.status === "ok").length;
  const recNoModelCount = recs.length - recOkCount;
  const totalUsers = totalUsersRes.count ?? 0;
  const newUsers = newUsersRes.count ?? 0;
  const totalSessions = sessionsRes.count ?? 0;

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
            Halaman admin
          </p>
          <h1 className="mt-3 font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink dark:text-zinc-100 sm:text-4xl">
            Dashboard tren &amp; KPI
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Halo {current.profile.nama}. Ringkasan agregat pengguna, funnel, booking, kategori
            keraguan, dan pertanyaan chatbot yang belum terjawab untuk {periode} hari terakhir.
            Semua angka KPI adalah asumsi awal yang perlu divalidasi.
          </p>
        </div>
        <nav aria-label="Filter periode" className="flex gap-1.5">
          {PERIODE_OPTIONS.map((p) => {
            const active = p === periode;
            return (
              <Link
                key={p}
                href={`/admin?periode=${p}`}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                    : "rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }
              >
                {p} hari
              </Link>
            );
          })}
        </nav>
      </div>

      {errors.length > 0 ? (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
        >
          Sebagian data gagal dimuat ({errors.join(", ")}); angka terkait mungkin tidak lengkap.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Pengunjung unik"
          value={funnel.pengunjungUnik.toLocaleString("id-ID")}
          hint={`dari ${pageViews.length} page_view (anon_id unik)`}
        />
        <KpiCard
          label="Pengguna terdaftar"
          value={totalUsers.toLocaleString("id-ID")}
          hint={`${newUsers.toLocaleString("id-ID")} pengguna baru dalam periode`}
        />
        <KpiCard
          label="Rekomendasi dihitung"
          value={recs.length.toLocaleString("id-ID")}
          hint={`${recOkCount} ok · ${recNoModelCount} tidak ada model`}
        />
        <KpiCard
          label="Sesi chat"
          value={totalSessions.toLocaleString("id-ID")}
          hint="sesi baru dalam periode"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Funnel & konversi */}
        <section
          aria-labelledby="funnel-heading"
          className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2
            id="funnel-heading"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Funnel &amp; konversi booking
          </h2>
          <p className="mt-1 text-xs leading-5 text-zinc-500">
            Konversi booking = <code>booking_created ÷ pengunjung unik</code> dari tabel events.
          </p>
          <div className="mt-4 flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {funnel.konversiPersen === null ? "—" : `${funnel.konversiPersen}%`}
            </span>
            <span className="text-xs text-zinc-500">
              target KPI 8% (asumsi awal; baseline 3%)
            </span>
          </div>

          <ol className="mt-4 space-y-3">
            {[
              { label: "Pengunjung unik", value: funnel.pengunjungUnik },
              { label: "Selesai rekomendasi", value: funnel.rekomendasiSelesai },
              { label: "Booking dibuat", value: funnel.bookingDibuat },
            ].map((step) => {
              const pct =
                funnel.pengunjungUnik > 0
                  ? Math.min(100, (step.value / funnel.pengunjungUnik) * 100)
                  : 0;
              return (
                <li key={step.label}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {step.label}
                    </span>
                    <span className="tabular-nums text-zinc-600 dark:text-zinc-400">
                      {step.value.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-[11px] leading-5 text-zinc-500">
            Event dicatat dari halaman publik &amp; alur utama: <code>page_view</code> (anon_id),{" "}
            <code>recommendation_completed</code>, dan <code>booking_created</code>.
          </p>
        </section>

        {/* Booking per status */}
        <section
          aria-labelledby="booking-status-heading"
          className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2
            id="booking-status-heading"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Booking per status
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            {bookings.length} booking dibuat dalam {periode} hari terakhir.
          </p>
          <ul className="mt-4 space-y-3">
            {BOOKING_STATUSES.map((status) => {
              const count = bookingByStatus[status];
              const pct = bookings.length > 0 ? (count / bookings.length) * 100 : 0;
              return (
                <li key={status}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TINGKAT_MINAT_BADGE.sedang}`}>
                      {STATUS_LABEL[status]}
                    </span>
                    <span className="tabular-nums text-zinc-600 dark:text-zinc-400">{count}</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">
            Perubahan status booking dilakukan oleh sales dealer terkait (konfirmasi, selesai,
            batal); dashboard admin menampilkan agregat semua dealer.
          </p>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Distribusi kategori keraguan */}
        <section
          aria-labelledby="kategori-heading"
          className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2
            id="kategori-heading"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Distribusi kategori keraguan
          </h2>
          <p className="mt-1 text-xs leading-5 text-zinc-500">
            {totalConcern} concerns diperbarui dalam periode; dihitung per kategori (utama +
            kategori lain) dan ditumpuk per tingkat minat.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-zinc-600 dark:text-zinc-400">
            {(["tinggi", "sedang", "rendah"] as TingkatMinat[]).map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <span className={`inline-block h-2.5 w-2.5 rounded-sm ${TINGKAT_BAR_COLOR[t]}`} />
                {TINGKAT_MINAT_LABEL[t]}
              </span>
            ))}
          </div>

          <ul className="mt-3 space-y-3.5">
            {KATEGORI_KERAGUAN.map((k: KategoriKeraguan) => {
              const item = distribusi[k];
              const pct = (item.total / maxKategori) * 100;
              return (
                <li key={k}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {KATEGORI_LABEL[k]}
                    </span>
                    <span className="text-xs tabular-nums text-zinc-500">
                      {item.total} total · utama {item.utama} · lain {item.lain}
                    </span>
                  </div>
                  <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    {item.total > 0 ? (
                      <div className="flex h-full" style={{ width: `${pct}%` }}>
                        {(["tinggi", "sedang", "rendah"] as TingkatMinat[]).map((t) => {
                          const bagian = item.perTingkat[t];
                          if (bagian === 0) return null;
                          return (
                            <div
                              key={t}
                              className={`h-full ${TINGKAT_BAR_COLOR[t]}`}
                              style={{ width: `${(bagian / item.total) * 100}%` }}
                              title={`${TINGKAT_MINAT_LABEL[t]}: ${bagian}`}
                            />
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Permintaan sales per dealer */}
        <section
          aria-labelledby="permintaan-dealer-heading"
          className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h2
            id="permintaan-dealer-heading"
            className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Permintaan &ldquo;Minta dihubungi sales&rdquo; per dealer
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            {requests.length} permintaan dalam {periode} hari terakhir.
          </p>
          {dealerRequestRows.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">Belum ada permintaan pada periode ini.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {dealerRequestRows.map((d) => (
                <li key={d.dealerId}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">{d.nama}</span>
                    <span className="text-xs tabular-nums text-zinc-500">
                      {d.total} total · {d.baru} baru
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${(d.total / maxDealerReq) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <BarListSection
          id="top-model-rekomendasi"
          title="Model paling diminati — rekomendasi (rank 1)"
          emptyText="Belum ada item rekomendasi pada periode ini."
          rows={topRecModels.map((m) => ({
            key: m.modelId,
            label: namaModel(modelMap.get(m.modelId)),
            count: m.jumlah,
            max: maxTopRec,
          }))}
        />
        <BarListSection
          id="top-model-booking"
          title="Model paling diminati — booking"
          emptyText="Belum ada booking pada periode ini."
          rows={topBookingModels.map((m) => ({
            key: m.modelId,
            label: namaModel(modelMap.get(m.modelId)),
            count: m.jumlah,
            max: maxTopBooking,
          }))}
        />
      </div>

      {/* Pertanyaan chatbot tidak_tahu / ditolak */}
      <section
        aria-labelledby="pertanyaan-heading"
        className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h2
          id="pertanyaan-heading"
          className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Pertanyaan chatbot yang belum terjawab
        </h2>
        <p className="mt-1 text-xs leading-5 text-zinc-500">
          Jawaban <code>tidak_tahu</code> / <code>ditolak</code> dalam {periode} hari terakhir,
          sebagai masukan penambahan dokumen resmi.
        </p>
        {pertanyaanTidakTahu.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">
            Tidak ada pertanyaan yang tidak terjawab pada periode ini.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {pertanyaanTidakTahu.map((q) => (
              <li
                key={q.id}
                className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={
                      q.kategori_jawaban === "ditolak"
                        ? "rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        : "rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                    }
                  >
                    {q.kategori_jawaban}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {formatTanggalWaktu(q.created_at)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  &ldquo;{q.pertanyaan}&rdquo;
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}

function BarListSection({
  id,
  title,
  emptyText,
  rows,
}: {
  id: string;
  title: string;
  emptyText: string;
  rows: Array<{ key: string; label: string; count: number; max: number }>;
}) {
  return (
    <section
      aria-labelledby={id}
      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 id={id} className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">{emptyText}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{row.label}</span>
                <span className="tabular-nums text-zinc-600 dark:text-zinc-400">{row.count}</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{ width: `${(row.count / row.max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
