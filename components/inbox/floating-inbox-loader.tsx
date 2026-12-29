import {
  FloatingInbox,
  type InboxBooking,
} from "@/components/inbox/floating-inbox";
import type { NotificationItem } from "@/components/notifications/notifications-client";
import { requireRole } from "@/lib/auth/server";
import { isBookingStatus } from "@/lib/booking/status";
import { createClient } from "@/lib/supabase/server";

/**
 * Server Component pemuat data Inbox (notifikasi + booking saya) untuk
 * halaman pembeli. Dipasang di layout pembeli dan halaman "/".
 */
export async function FloatingInboxLoader({ initialOpen = false }: { initialOpen?: boolean }) {
  const current = await requireRole(["pembeli"]);
  const supabase = await createClient();

  const [notificationsRes, bookingsRes] = await Promise.all([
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
  ]);

  const bookings = (bookingsRes.data ?? []) as unknown as Array<{
    id: string;
    model_id: string;
    dealer_id: string;
    tanggal: string;
    slot: string;
    status: string;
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
