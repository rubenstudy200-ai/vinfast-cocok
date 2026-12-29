/**
 * Helper env server-side. Tidak memvalidasi saat modul diimpor agar `next build`
 * tetap bisa berjalan tanpa .env; error jelas baru dilempar saat dipakai.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Environment variable ${name} belum diisi di .env`);
  }
  return value;
}
