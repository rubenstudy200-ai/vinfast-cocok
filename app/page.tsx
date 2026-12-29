import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { AppShell } from "@/components/app-shell";
import { HeroVideo } from "@/components/home/hero-video";
import { modelImageSrc } from "@/lib/utils/images";
import {
  BookingClient,
  type BookingDealerOption,
  type BookingModelOption,
} from "@/components/booking/booking-client";
import type {
  ChatMessageItem,
  ChatSessionSummary,
  DealerOption,
} from "@/components/chat/chat-client";
import { FloatingChat } from "@/components/chat/floating-chat";
import {
  NotificationsClient,
  type NotificationItem,
} from "@/components/notifications/notifications-client";
import {
  RecommendationClient,
  type ShowcaseModel,
} from "@/components/recommendation/recommendation-client";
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
    <section id={id} className="scroll-mt-24 space-y-4 border-t border-zinc-200 pt-8">
      <h2 className="text-2xl font-bold tracking-tight text-ink">{title}</h2>
      {children}
    </section>
  );
}

export default async function PembeliDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ model?: string; chat?: string }>;
}) {
  const current = await requireRole(["pembeli"]);
  const { model: modelParam, chat: chatParam } = await searchParams;
  const supabase = await createClient();

  const [
    notificationsRes,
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
        "id, slug, nama, varian, harga_otr, kursi, baterai_kwh, jarak_tempuh_km, standar_jarak, gambar_url, diambil_pada, sumber_url",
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

  // Tahap kedua dijalankan paralel: pesan session terakhir + nama model/dealer booking.
  const [initialMessagesRes, bookingModelsRes, bookingDealersRes] = await Promise.all([
    initialSessionId
      ? supabase
          .from("chat_messages")
          .select("id, role, isi, sumber, kategori_jawaban, latency_ms, created_at")
          .eq("session_id", initialSessionId)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
      : Promise.resolve({ data: [] }),
    modelIds.length
      ? supabase.from("car_models").select("id, nama, varian").in("id", modelIds)
      : Promise.resolve({ data: [] }),
    dealerIds.length
      ? supabase.from("dealers").select("id, nama, kota").in("id", dealerIds)
      : Promise.resolve({ data: [] }),
  ]);
  const initialMessages: ChatMessageItem[] = normalizeMessages(
    initialMessagesRes.data as RawChatMessage[] | null,
  );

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
    slug: string;
    nama: string;
    varian: string | null;
    harga_otr: number | string;
    kursi: number | null;
    baterai_kwh: number | string;
    jarak_tempuh_km: number | string;
    standar_jarak: string;
    gambar_url: string | null;
    diambil_pada: string | null;
    sumber_url: string | null;
  }>;
  const showcaseModels: ShowcaseModel[] = modelsRaw.map((m) => ({
    id: m.id,
    slug: m.slug,
    nama: m.nama,
    varian: m.varian ?? null,
    harga_otr: Number(m.harga_otr),
    jarak_tempuh_km: Number(m.jarak_tempuh_km),
    baterai_kwh: Number(m.baterai_kwh),
    kursi: m.kursi ?? null,
    standar_jarak: m.standar_jarak ?? "NEDC",
    gambar_url: m.gambar_url ?? null,
    diambil_pada: m.diambil_pada ?? null,
    sumber_url: m.sumber_url ?? null,
  }));
  const bookingModels: BookingModelOption[] = modelsRaw.map((m) => ({
    id: m.id,
    nama: m.nama,
    varian: m.varian ?? null,
    gambar_url: modelImageSrc({ slug: m.slug, gambar_url: m.gambar_url }),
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
  const hasDocuments = (docsRes.count ?? 0) > 0;

  if (notificationsRes.error) console.error("[dashboard] notifikasi:", notificationsRes.error.message);
  if (chatSessionsRes.error) console.error("[dashboard] chat:", chatSessionsRes.error.message);
  if (modelsRes.error) console.error("[dashboard] model:", modelsRes.error.message);
  if (bookingsRes.error) console.error("[dashboard] booking:", bookingsRes.error.message);

  return (
    <>
      <VisitTracker />
      <AppShell role="pembeli" profile={current.profile} overlayHeader>
        <HeroVideo />
        <div className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <section id="rekomendasi" className="scroll-mt-24">
            <RecommendationClient models={showcaseModels} />
          </section>

          <section id="booking" className="scroll-mt-24 space-y-4 border-t border-zinc-200 pt-8">
            <BookingClient
              models={bookingModels}
              dealers={bookingDealers}
              initialModelId={modelParam}
              initialNama={current.profile.nama}
              initialTelepon={current.profile.telepon}
            />

            <div className="space-y-3 pt-2">
              <h3 className="text-lg font-semibold text-ink">Booking saya</h3>
              {bookings.length === 0 ? (
                <p className="rounded-xl border border-dashed border-zinc-300 bg-white px-4 py-6 text-center text-sm text-zinc-500">
                  Belum ada booking test drive.
                </p>
              ) : (
                <>
                  {/* Mobile: daftar kartu agar tidak perlu geser tabel ke samping */}
                  <ul className="space-y-2 sm:hidden">
                    {bookings.map((b) => {
                      const status = isBookingStatus(b.status) ? b.status : "diajukan";
                      return (
                        <li
                          key={b.id}
                          className="rounded-xl border border-zinc-200 bg-white p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold text-ink">
                                {modelMap.get(b.model_id) ?? "Model tidak tersedia"}
                              </p>
                              <p className="mt-0.5 text-xs leading-5 text-zinc-500">
                                {dealerMap.get(b.dealer_id) ?? "Dealer tidak tersedia"}
                              </p>
                            </div>
                            <span
                              className={`inline-block shrink-0 rounded-md px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[status]}`}
                            >
                              {STATUS_LABEL[status]}
                            </span>
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-3 border-t border-zinc-100 pt-3">
                            <p className="text-sm text-zinc-700">
                              {formatTanggalPanjang(b.tanggal)}{" "}
                              <span className="text-zinc-500">· {formatJamSlot(b.slot)} WIB</span>
                            </p>
                            <Link
                              href={`/booking/${b.id}`}
                              className="shrink-0 text-sm font-medium text-blue-700 underline underline-offset-2"
                            >
                              Detail
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Desktop: tabel */}
                  <div className="hidden overflow-x-auto rounded-xl border border-zinc-200 bg-white sm:block">
                    <table className="vf-table">
                      <thead>
                        <tr>
                          <th>Model &amp; dealer</th>
                          <th>Jadwal</th>
                          <th>Status</th>
                          <th>
                            <span className="sr-only">Aksi</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((b) => {
                          const status = isBookingStatus(b.status) ? b.status : "diajukan";
                          return (
                            <tr key={b.id}>
                              <td>
                                <p className="font-medium text-ink">
                                  {modelMap.get(b.model_id) ?? "Model tidak tersedia"}
                                </p>
                                <p className="mt-0.5 text-xs text-zinc-500">
                                  {dealerMap.get(b.dealer_id) ?? "Dealer tidak tersedia"}
                                </p>
                              </td>
                              <td className="whitespace-nowrap">
                                {formatTanggalPanjang(b.tanggal)}
                                <span className="block text-xs text-zinc-500">
                                  {formatJamSlot(b.slot)} WIB
                                </span>
                              </td>
                              <td>
                                <span
                                  className={`inline-block rounded-md px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[status]}`}
                                >
                                  {STATUS_LABEL[status]}
                                </span>
                              </td>
                              <td className="text-right">
                                <Link
                                  href={`/booking/${b.id}`}
                                  className="font-medium text-blue-700 underline underline-offset-2"
                                >
                                  Detail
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
            </div>
          </section>

          <Section id="simulasi-biaya" title="Simulasi biaya">
            <CostSimulationClient models={simulationModels} />
          </Section>

          <Section id="notifikasi" title="Notifikasi">
            <NotificationsClient initialItems={notifications} />
          </Section>

        </div>
      </AppShell>
      <FloatingChat
        initialSessions={sessions}
        initialSessionId={initialSessionId}
        initialMessages={initialMessages}
        dealers={chatDealers}
        hasDocuments={hasDocuments}
        initialOpen={chatParam === "1"}
      />
    </>
  );
}
