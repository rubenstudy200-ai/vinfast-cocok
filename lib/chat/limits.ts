/** Rate limit chat sederhana (PRD bagian 8): 20 pesan/jam/pengguna. */
export const CHAT_RATE_LIMIT_PER_HOUR = 20;
export const CHAT_RATE_WINDOW_MS = 60 * 60 * 1000;

/** True bila jumlah pesan pengguna dalam jendela 1 jam sudah mencapai batas. */
export function isChatRateLimited(messagesInWindow: number): boolean {
  return messagesInWindow >= CHAT_RATE_LIMIT_PER_HOUR;
}

/** Awal jendela rate limit (ISO string) untuk query `created_at >= since`. */
export function rateLimitSince(now: number = Date.now()): string {
  return new Date(now - CHAT_RATE_WINDOW_MS).toISOString();
}
