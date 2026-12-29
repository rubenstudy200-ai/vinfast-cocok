/**
 * Utilitas waktu & slot booking (PRD 4.2). Murni, aman untuk client & server.
 * Semua acuan tanggal/jam adalah WIB (UTC+7, tanpa DST).
 */

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
export const SLOT_DURASI_MENIT = 60;

/** Tanggal hari ini WIB dalam format YYYY-MM-DD. */
export function todayWib(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + WIB_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Menit sejak tengah malam WIB untuk `now`. */
export function nowWibMinutes(now: Date = new Date()): number {
  const shifted = new Date(now.getTime() + WIB_OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

/** Validasi format YYYY-MM-DD dan tanggal kalender yang benar (mis. tolak 2026-02-30). */
export function isValidTanggal(tanggal: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return false;
  const [y, m, d] = tanggal.split("-").map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/** "08:30" / "08:30:00" -> 510. Mengembalikan null bila format tidak valid. */
export function parseTimeToMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(time.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  const s = match[3] ? Number(match[3]) : 0;
  if (h < 0 || h > 23 || m < 0 || m > 59 || s < 0 || s > 59) return null;
  return h * 60 + m;
}

/** 510 -> "08:30". */
export function formatMinutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Normalisasi input jam menjadi "HH:MM:00" untuk kolom time Postgres. */
export function normalizeSlot(slot: string): string | null {
  const minutes = parseTimeToMinutes(slot);
  if (minutes === null) return null;
  return `${formatMinutesToTime(minutes)}:00`;
}

/** Slot "HH:MM" kanonik (tanpa detik). */
export function slotKey(slot: string): string | null {
  const minutes = parseTimeToMinutes(slot);
  return minutes === null ? null : formatMinutesToTime(minutes);
}

/**
 * Slot dari jam_buka sampai jam_tutup, durasi 60 menit. Slot terakhir harus
 * selesai tepat sebelum/tepat saat jam_tutup.
 */
export function generateSlots(jamBuka: string, jamTutup: string): string[] {
  const buka = parseTimeToMinutes(jamBuka);
  const tutup = parseTimeToMinutes(jamTutup);
  if (buka === null || tutup === null || tutup <= buka) return [];
  const slots: string[] = [];
  for (let start = buka; start + SLOT_DURASI_MENIT <= tutup; start += SLOT_DURASI_MENIT) {
    slots.push(formatMinutesToTime(start));
  }
  return slots;
}

export function isSlotInSchedule(
  slot: string,
  jamBuka: string,
  jamTutup: string,
): boolean {
  const key = slotKey(slot);
  if (!key) return false;
  return generateSlots(jamBuka, jamTutup).includes(key);
}

/**
 * True bila jadwal sudah lewat: tanggal sebelum hari ini WIB, atau tanggal
 * hari ini dan jam mulai slot ≤ jam sekarang WIB.
 */
export function isBookingInPast(
  tanggal: string,
  slot: string,
  now: Date = new Date(),
): boolean {
  const today = todayWib(now);
  if (tanggal < today) return true;
  if (tanggal > today) return false;
  const start = parseTimeToMinutes(slot);
  if (start === null) return true;
  return start <= nowWibMinutes(now);
}

export type SlotAlasan = "lewat" | "terisi" | null;

export type SlotAvailability = {
  slot: string;
  tersedia: boolean;
  alasan: SlotAlasan;
};

/**
 * Gabungkan slot jadwal dealer dengan slot yang sudah dibooking (booking aktif:
 * diajukan/dikonfirmasi) dan waktu sekarang.
 */
export function buildSlotAvailability(params: {
  jamBuka: string;
  jamTutup: string;
  tanggal: string;
  bookedSlots: string[];
  now?: Date;
}): SlotAvailability[] {
  const booked = new Set(
    params.bookedSlots
      .map((s) => slotKey(s))
      .filter((s): s is string => s !== null),
  );
  const now = params.now ?? new Date();
  return generateSlots(params.jamBuka, params.jamTutup).map((slot) => {
    if (isBookingInPast(params.tanggal, slot, now)) {
      return { slot, tersedia: false, alasan: "lewat" as const };
    }
    if (booked.has(slot)) {
      return { slot, tersedia: false, alasan: "terisi" as const };
    }
    return { slot, tersedia: true, alasan: null };
  });
}
