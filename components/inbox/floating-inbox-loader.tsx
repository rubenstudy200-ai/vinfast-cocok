import {
  FloatingInbox,
  type InboxBooking,
} from "@/components/inbox/floating-inbox";
import type { NotificationItem } from "@/components/notifications/notifications-client";
import { requireRole } from "@/lib/auth/server";
import { isBookingStatus } from "@/lib/booking/status";
import { getCatalogDealers, getCatalogModels } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/server";

/**
 * Server Component pemuat data Inbox (notifikasi + booking saya) untuk
 * halaman pembeli. Notifikasi & booking diambil paralel; nama model/dealer
 * diambil dari cache katalog (tanpa query tambahan).
 */
export async function FloatingInboxLoader({ initialOpen = false }: { initialOpen?: boolean }) {
  const current = await requireRole(["pembeli"]);
  const supabase = await createClient();

  const [notificationsRes, bookingsRes, models, dealers] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, tipe, judul, isi, link, dibaca, created_at")
      .eq("user_id", current.userId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("bookings")
      .select("id, model_id, dealer_id, tanggal, slot, status, created_at")
      .eq("user_id", current.userId)
      .order("tanggal", { ascending: false })
      .order("slot", { ascending: false })
      .limit(50),
    getCatalogModels(),
    getCatalogDealers(),
  ]);

  const bookings = (bookingsRes.data ?? []) as unknown as Array<{
    id: string;
    model_id: string;
    dealer_id: string;
    tanggal: string;
    slot: string;
    status: string;
  }>;

  const modelMap = new Map(models.map((m) => [m.id, m.varian ? `${m.nama} ${m.varian}` : m.nama]));
  const dealerMap = new Map(dealers.map((d) => [d.id, `${d.nama} · ${d.kota}`]));

  const notifications = (notificationsRes.data ?? []) as unknown as NotificationItem[];
  const inboxBookings: InboxBooking[] = bookings.map((b) => ({
    id: b.id,
    model: modelMap.get(b.model_id) ?? "Model tidak tersedia",
    dealer: dealerMap.get(b.dealer_id) ?? "Dealer tidak tersedia",
    tanggal: b.tanggal,
    slot: b.slot,
    status: isBookingStatus(b.status) ? b.status : "diajukan",
  }));

  if (notificationsRes.error) console.error("[inbox] notifikasi:", notificationsRes.error.message);
  if (bookingsRes.error) console.error("[inbox] booking:", bookingsRes.error.message);

  return (
    <FloatingInbox
      initialNotifications={notifications}
      bookings={inboxBookings}
      initialOpen={initialOpen}
    />
  );
}
