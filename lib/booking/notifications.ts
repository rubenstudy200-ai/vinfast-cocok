import { formatJamSlot, formatTanggalPanjang } from "@/lib/utils/format";
import { STATUS_LABEL, type BookingStatus } from "./status";

/**
 * Penyusun baris notifikasi booking (PRD 4.2 & tipe notifikasi).
 * Murni agar mudah diuji; insert dilakukan server dengan service role.
 */

export type NotificationInsert = {
  user_id: string;
  tipe: "booking_baru" | "status_booking";
  judul: string;
  isi: string;
  link: string;
  dibaca: boolean;
};

export type BookingNotificationContext = {
  bookingId: string;
  userId: string;
  pembeliNama: string;
  modelNama: string;
  dealerNama: string;
  tanggal: string;
  slot: string;
};

function jadwalLabel(ctx: Pick<BookingNotificationContext, "tanggal" | "slot">): string {
  return `${formatTanggalPanjang(ctx.tanggal)} pukul ${formatJamSlot(ctx.slot)} WIB`;
}

/** Notifikasi saat booking dibuat: `booking_baru` untuk sales dealer + `status_booking` untuk pembeli. */
export function buildBookingCreatedNotifications(
  ctx: BookingNotificationContext,
  salesUserIds: string[],
): NotificationInsert[] {
  const rows: NotificationInsert[] = [];
  const jadwal = jadwalLabel(ctx);

  for (const salesUserId of salesUserIds) {
    rows.push({
      user_id: salesUserId,
      tipe: "booking_baru",
      judul: "Booking test drive baru",
      isi: `${ctx.pembeliNama} mengajukan booking test drive ${ctx.modelNama} di ${ctx.dealerNama} pada ${jadwal}.`,
      link: "/sales/booking",
      dibaca: false,
    });
  }

  rows.push({
    user_id: ctx.userId,
    tipe: "status_booking",
    judul: "Booking test drive diajukan",
    isi: `Booking test drive ${ctx.modelNama} di ${ctx.dealerNama} pada ${jadwal} telah diajukan dan menunggu konfirmasi dealer.`,
    link: `/booking/${ctx.bookingId}`,
    dibaca: false,
  });

  return rows;
}

/** Teks notifikasi untuk pembeli saat status booking berubah. */
export function buildStatusChangeMessage(
  ctx: BookingNotificationContext,
  statusBaru: BookingStatus,
): string {
  const jadwal = jadwalLabel(ctx);
  switch (statusBaru) {
    case "dikonfirmasi":
      return `Booking test drive ${ctx.modelNama} di ${ctx.dealerNama} pada ${jadwal} telah dikonfirmasi dealer.`;
    case "selesai":
      return `Booking test drive ${ctx.modelNama} di ${ctx.dealerNama} pada ${jadwal} telah selesai. Terima kasih telah mencoba kendaraan VinFast.`;
    case "batal":
      return `Booking test drive ${ctx.modelNama} di ${ctx.dealerNama} pada ${jadwal} telah dibatalkan.`;
    case "diajukan":
      return `Booking test drive ${ctx.modelNama} di ${ctx.dealerNama} pada ${jadwal} berstatus diajukan.`;
  }
}

/** Notifikasi untuk pembeli setiap status booking berubah. */
export function buildStatusChangedNotification(
  ctx: BookingNotificationContext,
  statusBaru: BookingStatus,
): NotificationInsert {
  return {
    user_id: ctx.userId,
    tipe: "status_booking",
    judul: `Booking ${STATUS_LABEL[statusBaru].toLowerCase()}`,
    isi: buildStatusChangeMessage(ctx, statusBaru),
    link: `/booking/${ctx.bookingId}`,
    dibaca: false,
  };
}
