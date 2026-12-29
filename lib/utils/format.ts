/** Helper format tampilan (bahasa Indonesia, WIB). Murni, aman untuk client & server. */

/** Format angka rupiah tanpa desimal: 230130000 -> "Rp 230.130.000". */
export function formatRupiah(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `Rp ${sign}${digits}`;
}

/** Format angka desimal gaya Indonesia: 2.5 -> "2,5" (maks `maxFractionDigits`). */
export function formatDesimal(value: number, maxFractionDigits = 1): string {
  if (!Number.isFinite(value)) return "-";
  const factor = 10 ** maxFractionDigits;
  const rounded = Math.round(value * factor) / factor;
  return String(rounded).replace(".", ",");
}

function parseDateValue(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Tanggal tanpa jam (YYYY-MM-DD) diperlakukan sebagai tanggal WIB.
  const date = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00+07:00` : trimmed,
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "2026-12-29" -> "29 Desember 2026". */
export function formatTanggalPanjang(value: string | null | undefined): string {
  if (!value) return "tanggal belum tersedia";
  const date = parseDateValue(value);
  if (!date) return value;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

/** Timestamp ISO -> "29 Des 2026, 14.05 WIB". */
export function formatTanggalWaktu(value: string | null | undefined): string {
  if (!value) return "-";
  const date = parseDateValue(value);
  if (!date) return value;
  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${formatted} WIB`;
}

/** "10:00:00" atau "10:00" -> "10:00". */
export function formatJamSlot(slot: string): string {
  return slot.slice(0, 5);
}
