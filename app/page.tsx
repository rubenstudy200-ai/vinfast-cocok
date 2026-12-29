import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { AppShell } from "@/components/app-shell";
import {
  BookingClient,
  type BookingDealerOption,
  type BookingModelOption,
} from "@/components/booking/booking-client";
import {
  ChatClient,
  type ChatMessageItem,
  type ChatSessionSummary,
  type DealerOption,
} from "@/components/chat/chat-client";
import {
  NotificationsClient,
  type NotificationItem,
} from "@/components/notifications/notifications-client";
import { ProfileForm } from "@/components/profile/profile-form";
import { RecommendationClient } from "@/components/recommendation/recommendation-client";
import {
  CostSimulationClient,
  type SimulationModelOption,
} from "@/components/simulation/cost-simulation-client";
import { requireRole } from "@/lib/auth/server";
import {
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  isBookingStatus,
} from "@/lib/booking/status";
import { createClient } from "@/lib/supabase/server";
import { formatJamSlot, formatTanggalPanjang } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Dashboard — VinFast Cocok" };

type RawChatMessage = {
  id: string;
  role: "user" | "assistant";
  isi: string;
  sumber: unknown;
  kategori_jawaban: string | null;
  latency_ms: number | null;
  created_at: string;
};

function normalizeMessages(rows: RawChatMessage[] | null | undefined): ChatMessageItem[] {
  return (rows ?? []).map((m) => ({
    id: m.id,
    role: m.role,
    isi: m.isi,
    sumber: Array.isArray(m.sumber) ? (m.sumber as ChatMessageItem["sumber"]) : [],
    kategori_jawaban: m.kategori_jawaban,
    latency_ms: m.latency_ms,
    created_at: m.created_at,
  }));
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-36 border-t border-zinc-200 pt-8">
      <h2 className="font-display text-3xl font-medium uppercase leading-none tracking-[0.01em] text-ink">
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default async function PembeliDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string }>;
}) {
  const current = await requireRole(["pembeli"]);
  const { model: modelParam } = await searchParams;
  const supabase = await createClient();

  const [
    notificationsRes,
    unreadRes,
    recCountRes,
    chatSessionsRes,
    dealersRes,
    docsRes,
    modelsRes,
    bookingsRes,
  ] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, tipe, judul, isi, link, dibaca, created_at")
      .eq("user_id", current.userId)
      .order("created_at", { ascending: false })
      .limit(50),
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
      .from("chat_sessions")
      .select("id, judul, consent_followup, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(30),
    supabase
      .from("dealers")
      .select("id, nama, kota, jam_buka, jam_tutup")
      .eq("aktif", true)
      .order("nama"),
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("aktif", true),
    supabase
      .from("car_models")
      .select(
        "id, nama, varian, baterai_kwh, jarak_tempuh_km, standar_jarak, diambil_pada, sumber_url",
      )
      .eq("aktif", true)
      .order("nama", { ascending: true })
      .order("varian", { ascending: true }),
    supabase
      .from("bookings")
      .select("id, model_id, dealer_id, tanggal, slot, status, created_at")
      .eq("user_id", current.userId)
      .order("tanggal", { ascending: false })
      .order("slot", { ascending: false })
      .limit(50),
  ]);

  const sessions = (chatSessionsRes.data ?? []) as unknown as ChatSessionSummary[];
  const initialSessionId = sessions[0]?.id ?? null;
  let initialMessages: ChatMessageItem[] = [];
  if (initialSessionId) {
    const { data } = await supabase
      .from("chat_messages")
      .select("id, role, isi, sumber, kategori_jawaban, latency_ms, created_at")
      .eq("session_id", initialSessionId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    initialMessages = normalizeMessages(data as RawChatMessage[] | null);
  }

  const dealersRaw = (dealersRes.data ?? []) as unknown as Array<{
    id: string;
    nama: string;
    kota: string;
    jam_buka: string;
    jam_tutup: string;
  }>;
  const chatDealers: DealerOption[] = dealersRaw.map((d) => ({
    id: d.id,
    nama: d.nama,
    kota: d.kota,
  }));
  const bookingDealers: BookingDealerOption[] = dealersRaw.map((d) => ({
    id: d.id,
    nama: d.nama,
    kota: d.kota,
    jam_buka: String(d.jam_buka),
    jam_tutup: String(d.jam_tutup),
  }));

  const modelsRaw = (modelsRes.data ?? []) as unknown as Array<{
    id: string;
    nama: string;
    varian: string | null;
    baterai_kwh: number | string;
    jarak_tempuh_km: number | string;
    standar_jarak: string;
    diambil_pada: string | null;
    sumber_url: string | null;
  }>;
  const bookingModels: BookingModelOption[] = modelsRaw.map((m) => ({
    id: m.id,
    nama: m.nama,
    varian: m.varian ?? null,
  }));
  const simulationModels: SimulationModelOption[] = modelsRaw.map((m) => ({
    id: m.id,
    nama: m.nama,
    varian: m.varian ?? null,
    baterai_kwh: Number(m.baterai_kwh),
    jarak_tempuh_km: Number(m.jarak_tempuh_km),
    standar_jarak: m.standar_jarak ?? "NEDC",
    diambil_pada: m.diambil_pada ?? null,
    sumber_url: m.sumber_url ?? null,
  }));

  const bookings = (bookingsRes.data ?? []) as unknown as Array<{
    id: string;
    model_id: string;
    dealer_id: string;
    tanggal: string;
    slot: string;
    status: string;
    created_at: string;
  }>;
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
    ((bookingModelsRes.data ?? []) as unknown as Array<{
      id: string;
      nama: string;
      varian: string | null;
    }>).map((m) => [m.id, m.varian ? `${m.nama} ${m.varian}` : m.nama]),
  );
  const dealerMap = new Map(
    ((bookingDealersRes.data ?? []) as unknown as Array<{
      id: string;
      nama: string;
      kota: string;
    }>).map((d) => [d.id, `${d.nama} · ${d.kota}`]),
  );

  const notifications = (notificationsRes.data ?? []) as unknown as NotificationItem[];
  const unread = unreadRes.count ?? 0;
  const recCount = recCountRes.count ?? 0;
  const activeBooking = bookings.filter(
    (b) => b.status === "diajukan" || b.status === "dikonfirmasi",
  ).length;
  const hasDocuments = (docsRes.count ?? 0) > 0;

  if (notificationsRes.error) console.error("[dashboard] notifikasi:", notificationsRes.error.message);
  if (chatSessionsRes.error) console.error("[dashboard] chat:", chatSessionsRes.error.message);
  if (modelsRes.error) console.error("[dashboard] model:", modelsRes.error.message);
  if (bookingsRes.error) console.error("[dashboard] booking:", bookingsRes.error.message);

  return (
    <>
      <VisitTracker />
      <AppShell role="pembeli" profile={current.profile}>
        <div className="mx-auto max-w-6xl space-y-12 pb-10">
          <header>
            <h1 className="font-display text-4xl font-medium uppercase leading-[0.98] tracking-[-0.01em] text-ink sm:text-5xl">
              Halo, {current.profile.nama}.
            </h1>
            <div className="mt-6 grid grid-cols-3 border-y border-zinc-200">
              <div className="py-4 pr-4">
                <p className="text-2xl font-medium leading-none tabular-nums text-ink sm:text-3xl">
                  {unread}
                </p>
                <p className="mt-1.5 text-xs text-zinc-500">Notifikasi belum dibaca</p>
              </div>
              <div className="border-l border-zinc-200 px-4 py-4">
                <p className="text-2xl font-medium leading-none tabular-nums text-ink sm:text-3xl">
                  {activeBooking}
                </p>
                <p className="mt-1.5 text-xs text-zinc-500">Booking aktif</p>
              </div>
              <div className="border-l border-zinc-200 px-4 py-4">
                <p className="text-2xl font-medium leading-none tabular-nums text-ink sm:text-3xl">
                  {recCount}
                </p>
                <p className="mt-1.5 text-xs text-zinc-500">Rekomendasi tersimpan</p>
              </div>
            </div>
          </header>

          <Section id="rekomendasi" title="Rekomendasi">
            <RecommendationClient />
          </Section>

          <Section id="chat" title="Chatbot">
            {!hasDocuments ? (
              <p
                role="status"
                className="mb-4 rounded-sm border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm leading-6 text-zinc-700"
              >
                Dokumen resmi untuk RAG belum tersedia di database. Chatbot akan menjawab
                &ldquo;belum menemukan informasi&rdquo; sampai dokumen resmi ditambahkan dan
                diindeks.
              </p>
            ) : null}
            <ChatClient
              initialSessions={sessions}
              initialSessionId={initialSessionId}
              initialMessages={initialMessages}
              dealers={chatDealers}
            />
          </Section>

          <Section id="simulasi-biaya" title="Simulasi Biaya">
            <CostSimulationClient models={simulationModels} />
          </Section>

          <Section id="booking" title="Booking">
            <BookingClient
              models={bookingModels}
              dealers={bookingDealers}
              initialModelId={modelParam}
            />

            <div className="mt-8 border-t border-zinc-200 pt-6">
              <h3 className="font-display text-2xl font-medium uppercase leading-none tracking-[0.01em] text-ink">
                Booking saya
              </h3>
              {bookings.length === 0 ? (
                <p className="mt-4 border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">
                  Belum ada booking test drive.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-zinc-200 border-y border-zinc-200">
                  {bookings.map((b) => {
                    const status = isBookingStatus(b.status) ? b.status : "diajukan";
                    return (
                      <li
                        key={b.id}
                        className="flex flex-wrap items-start justify-between gap-3 py-4"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-ink">
                            {modelMap.get(b.model_id) ?? "Model tidak tersedia"}
                          </p>
                          <p className="mt-0.5 text-sm text-zinc-500">
                            {dealerMap.get(b.dealer_id) ?? "Dealer tidak tersedia"}
                          </p>
                          <p className="mt-1 text-sm tabular-nums text-zinc-700">
                            {formatTanggalPanjang(b.tanggal)} · {formatJamSlot(b.slot)} WIB
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-4">
                          <span
                            className={`rounded-sm px-2.5 py-1 text-xs font-semibold ${STATUS_BADGE_CLASS[status]}`}
                          >
                            {STATUS_LABEL[status]}
                          </span>
                          <Link
                            href={`/booking/${b.id}`}
                            className="text-sm font-medium text-ink underline underline-offset-4 hover:text-emerald-700"
                          >
                            Detail
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Section>

          <Section id="notifikasi" title="Notifikasi">
            <NotificationsClient initialItems={notifications} />
          </Section>

          <Section id="profil" title="Profil">
            <div className="max-w-xl border border-zinc-200 bg-white p-5">
              <p className="text-sm text-zinc-600">{current.profile.email}</p>
              <div className="mt-4">
                <ProfileForm nama={current.profile.nama} telepon={current.profile.telepon} />
              </div>
            </div>
          </Section>
        </div>
      </AppShell>
    </>
  );
}
