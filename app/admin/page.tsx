import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CountUp, type CountUpFormat } from "@/components/ui/count-up";
import { Reveal } from "@/components/ui/reveal";
import { SlidingTabLinks } from "@/components/ui/sliding-tab-links";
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

const CARD =
  "rounded-2xl bg-white p-5 shadow-[0_2px_10px_rgba(16,24,40,0.04)]";

function KpiCard({
  label,
  value,
  format = "integer",
  hint,
  icon,
}: {
  label: string;
  value: number;
  format?: CountUpFormat;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <div className={`${CARD} flex flex-col`}>
      <div className="flex items-start justify-between gap-3">
        <p className="pt-0.5 text-sm font-semibold text-zinc-900">{label}</p>
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700"
        >
          {icon}
        </span>
      </div>
      <p className="mt-3 text-[30px] font-bold leading-none tracking-tight tabular-nums text-ink">
        <CountUp value={value} format={format} id={`kpi-${label}`} />
      </p>
      {hint ? <p className="mt-2 text-xs leading-5 text-zinc-500">{hint}</p> : null}
    </div>
  );
}

function namaModel(model: ModelRow | undefined): string {
  if (!model) return "Model tidak tersedia";
  return model.varian ? `${model.nama} ${model.varian}` : model.nama;
}

function namaPendekModel(model: ModelRow | undefined): string {
  if (!model) return "Model";
  const lengkap = model.varian ? `${model.nama} ${model.varian}` : model.nama;
  return lengkap.replace(/^VinFast\s+/i, "");
}

/** Donut chart SVG ringan (tanpa library) untuk ringkasan proporsi. */
function Donut({
  segments,
  total,
  centerTop,
  centerBottom,
}: {
  segments: Array<{ value: number; color: string }>;
  total: number;
  centerTop?: string;
  centerBottom?: string;
}) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const tebal = 15;
  let offset = 0;
  const adaData = total > 0;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="h-28 w-28 -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="#f1f3f6"
          strokeWidth={tebal}
        />
        {adaData
          ? segments
              .filter((s) => s.value > 0)
              .map((s, i) => {
                const panjang = (s.value / total) * c;
                const el = (
                  <circle
                    key={i}
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={tebal}
                    strokeDasharray={`${panjang} ${c - panjang}`}
                    strokeDashoffset={-offset}
                  />
                );
                offset += panjang;
                return el;
              })
          : null}
      </svg>
      {centerTop ? (
        <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-bold leading-none tabular-nums text-ink">
            {centerTop}
          </span>
          {centerBottom ? (
            <span className="mt-0.5 text-[10px] font-medium text-zinc-500">
              {centerBottom}
            </span>
          ) : null}
        </span>
      ) : null}
    </div>
  );
}

function IkonPengunjung() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]">
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.5 19.5c.4-3.2 2.6-5 5.5-5s5.1 1.8 5.5 5M16 5.5a2.8 2.8 0 0 1 0 5.4M17 14.6c1.9.4 3.1 1.9 3.5 4.4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IkonPengguna() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]">
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 20c.6-3.8 3.2-6 7-6s6.4 2.2 7 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IkonRekomendasi() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]">
      <path
        d="M12 3.5l2 4.2 4.6.6-3.4 3.2.9 4.6L12 13.9l-4.1 2.2.9-4.6L5.4 8.3l4.6-.6L12 3.5z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M19 16.5v4M17 18.5h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function IkonChat() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-[18px] w-[18px]">
      <path
        d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16H9l-4.5 3.5V6.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M8 8.5h8M8 11.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const TINGKAT_BAR_COLOR: Record<TingkatMinat, string> = {
  tinggi: "bg-emerald-500",
  sedang: "bg-amber-400",
  rendah: "bg-zinc-300",
};

const BOOKING_DONUT_COLOR: Record<BookingStatus, string> = {
  diajukan: "#1d4ed8",
  dikonfirmasi: "#f59e0b",
  selesai: "#10b981",
  batal: "#ef4444",
};

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  await requireRole(["admin"]);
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

  const distribusi = hitungDistribusiKategori(concerns);
  const maxKategori = Math.max(1, ...KATEGORI_KERAGUAN.map((k) => distribusi[k].total));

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
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            Dashboard admin
          </h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-zinc-500">
            Ringkasan {periode} hari terakhir. Semua angka KPI adalah asumsi awal yang perlu
            divalidasi.
          </p>
        </div>
        <SlidingTabLinks
          ariaLabel="Filter periode"
          className="w-full sm:w-64"
          links={PERIODE_OPTIONS.map((p) => ({
            href: `/admin?periode=${p}`,
            label: `${p} hari`,
            active: p === periode,
          }))}
        />
      </div>

      {errors.length > 0 ? (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800"
        >
          Sebagian data gagal dimuat ({errors.join(", ")}); angka terkait mungkin tidak lengkap.
        </p>
      ) : null}

      <Reveal className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Pengunjung unik"
          value={funnel.pengunjungUnik}
          hint={`dari ${pageViews.length} page_view (anon_id unik)`}
          icon={<IkonPengunjung />}
        />
        <KpiCard
          label="Pengguna terdaftar"
          value={totalUsers}
          hint={`${newUsers.toLocaleString("id-ID")} pengguna baru dalam periode`}
          icon={<IkonPengguna />}
        />
        <KpiCard
          label="Rekomendasi dihitung"
          value={recs.length}
          hint={`${recOkCount} ok · ${recNoModelCount} tidak ada model`}
          icon={<IkonRekomendasi />}
        />
        <KpiCard
          label="Sesi chat"
          value={totalSessions}
          hint="sesi baru dalam periode"
          icon={<IkonChat />}
        />
      </Reveal>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Funnel & konversi */}
        <section aria-labelledby="funnel-heading" className={CARD}>
          <h2 id="funnel-heading" className="text-base font-semibold text-ink">
            Funnel &amp; konversi booking
          </h2>
          <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:gap-7">
            <Donut
              total={100}
              segments={[{ value: funnel.konversiPersen ?? 0, color: "#1d4ed8" }]}
              centerTop={funnel.konversiPersen === null ? "—" : `${funnel.konversiPersen}%`}
              centerBottom="konversi"
            />
            <div className="min-w-0 flex-1 space-y-3.5">
              <p className="text-xs text-zinc-500">
                Target KPI 8% (asumsi awal; baseline 3%)
              </p>
              <ol className="space-y-3">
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
                        <span className="font-medium text-zinc-700">{step.label}</span>
                        <span className="tabular-nums text-zinc-500">
                          {step.value.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                        <div
                          className="h-full rounded-full bg-[#1d4ed8]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </section>

        {/* Booking per status */}
        <section aria-labelledby="booking-status-heading" className={CARD}>
          <h2 id="booking-status-heading" className="text-base font-semibold text-ink">
            Booking per status
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            {bookings.length} booking dibuat dalam {periode} hari terakhir.
          </p>
          <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:gap-7">
            <Donut
              total={bookings.length}
              segments={BOOKING_STATUSES.map((status) => ({
                value: bookingByStatus[status],
                color: BOOKING_DONUT_COLOR[status],
              }))}
              centerTop={bookings.length.toLocaleString("id-ID")}
              centerBottom="booking"
            />
            <ul className="min-w-0 flex-1 space-y-3">
              {BOOKING_STATUSES.map((status) => {
                const jumlah = bookingByStatus[status];
                const pct =
                  bookings.length > 0 ? Math.round((jumlah / bookings.length) * 100) : 0;
                return (
                  <li
                    key={status}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2 text-zinc-700">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: BOOKING_DONUT_COLOR[status] }}
                      />
                      <span className="truncate">{STATUS_LABEL[status]}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-zinc-500">
                      <span className="font-semibold text-ink">{jumlah}</span> · {pct}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Distribusi kategori keraguan */}
        <section aria-labelledby="kategori-heading" className={`${CARD} lg:col-span-3`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="kategori-heading" className="text-base font-semibold text-ink">
              Distribusi kategori keraguan
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
              {(["tinggi", "sedang", "rendah"] as TingkatMinat[]).map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-full ${TINGKAT_BAR_COLOR[t]}`}
                  />
                  {TINGKAT_MINAT_LABEL[t]}
                </span>
              ))}
            </div>
          </div>

          <ul className="mt-4 space-y-4">
            {KATEGORI_KERAGUAN.map((k: KategoriKeraguan) => {
              const item = distribusi[k];
              const pct = (item.total / maxKategori) * 100;
              return (
                <li key={k}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-zinc-800">{KATEGORI_LABEL[k]}</span>
                    <span className="text-xs tabular-nums text-zinc-500">
                      {item.total} total · utama {item.utama} · lain {item.lain}
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-zinc-100">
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
        <section aria-labelledby="permintaan-dealer-heading" className={`${CARD} lg:col-span-2`}>
          <h2 id="permintaan-dealer-heading" className="text-base font-semibold text-ink">
            Permintaan &ldquo;Minta dihubungi sales&rdquo; per dealer
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            {requests.length} permintaan dalam {periode} hari terakhir.
          </p>
          {dealerRequestRows.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">Belum ada permintaan pada periode ini.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {dealerRequestRows.map((d, i) => (
                <li
                  key={d.dealerId}
                  className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-3 ${
                    i % 2 === 0 ? "bg-zinc-50" : "bg-white"
                  }`}
                >
                  <span className="min-w-0 truncate text-sm font-medium text-zinc-800">
                    {d.nama}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">
                      Baru {d.baru}
                    </span>
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 tabular-nums text-zinc-700">
                      Total {d.total}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <ModelBarChart
          id="top-model-rekomendasi"
          title="Model paling diminati — rekomendasi (rank 1)"
          emptyText="Belum ada item rekomendasi pada periode ini."
          rows={topRecModels.map((m) => ({
            key: m.modelId,
            label: namaPendekModel(modelMap.get(m.modelId)),
            fullLabel: namaModel(modelMap.get(m.modelId)),
            count: m.jumlah,
            max: maxTopRec,
          }))}
        />
        <ModelBarChart
          id="top-model-booking"
          title="Model paling diminati — booking"
          emptyText="Belum ada booking pada periode ini."
          rows={topBookingModels.map((m) => ({
            key: m.modelId,
            label: namaPendekModel(modelMap.get(m.modelId)),
            fullLabel: namaModel(modelMap.get(m.modelId)),
            count: m.jumlah,
            max: maxTopBooking,
          }))}
        />
      </div>

      {/* Pertanyaan chatbot tidak_tahu / ditolak */}
      <section aria-labelledby="pertanyaan-heading" className={CARD}>
        <h2 id="pertanyaan-heading" className="text-base font-semibold text-ink">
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
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {pertanyaanTidakTahu.map((q) => (
              <li key={q.id} className="rounded-xl bg-zinc-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={
                      q.kategori_jawaban === "ditolak"
                        ? "rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-semibold text-zinc-700"
                        : "rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                    }
                  >
                    {q.kategori_jawaban}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {formatTanggalWaktu(q.created_at)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-zinc-900">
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

function ModelBarChart({
  id,
  title,
  emptyText,
  rows,
}: {
  id: string;
  title: string;
  emptyText: string;
  rows: Array<{
    key: string;
    label: string;
    fullLabel: string;
    count: number;
    max: number;
  }>;
}) {
  return (
    <section aria-labelledby={id} className={CARD}>
      <h2 id={id} className="text-base font-semibold text-ink">
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">{emptyText}</p>
      ) : (
        <div className="mt-5 flex items-end gap-2 sm:gap-3">
          {rows.map((row) => {
            const tinggi = Math.max(6, Math.round((row.count / row.max) * 100));
            return (
              <div key={row.key} className="flex min-w-0 flex-1 flex-col items-center">
                <span className="mb-1.5 text-xs font-semibold tabular-nums text-zinc-700">
                  {row.count}
                </span>
                <div className="flex h-32 w-full items-end justify-center">
                  <div className="relative h-full w-3 rounded-full bg-blue-50">
                    <div
                      className="absolute bottom-0 left-0 w-full rounded-full bg-[#1d4ed8]"
                      style={{ height: `${tinggi}%` }}
                    />
                  </div>
                </div>
                <span
                  title={row.fullLabel}
                  className="mt-2 w-full truncate text-center text-[10px] font-medium leading-4 text-zinc-500"
                >
                  {row.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
