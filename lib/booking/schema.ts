import { z } from "zod";
import { isValidTanggal, parseTimeToMinutes } from "./time";
import { BOOKING_ACTIONS } from "./status";

const uuid = z.string().uuid("ID tidak valid.");

/** Input pembuatan booking (PRD 4.2). `consent` wajib true di server. */
export const createBookingSchema = z.object({
  model_id: uuid,
  dealer_id: uuid,
  tanggal: z
    .string()
    .trim()
    .refine(isValidTanggal, "Tanggal tidak valid (format YYYY-MM-DD)."),
  slot: z
    .string()
    .trim()
    .refine((value) => parseTimeToMinutes(value) !== null, "Slot jam tidak valid."),
  catatan: z
    .union([
      z.string().trim().max(500, "Catatan maksimal 500 karakter."),
      z.null(),
    ])
    .optional()
    .transform((v) => (v ? v : null)),
  consent: z.literal(true, {
    error: "Persetujuan dihubungi sales wajib dicentang.",
  }),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

/** Body ubah status booking: { aksi }. */
export const bookingStatusSchema = z.object({
  aksi: z.enum(BOOKING_ACTIONS, {
    error: "Aksi status booking tidak dikenal.",
  }),
});

export type BookingStatusInput = z.infer<typeof bookingStatusSchema>;

/** Query slot: /api/bookings/slots?dealerId=...&tanggal=... */
export const bookingSlotsQuerySchema = z.object({
  dealerId: uuid,
  tanggal: z
    .string()
    .trim()
    .refine(isValidTanggal, "Tanggal tidak valid (format YYYY-MM-DD)."),
});
