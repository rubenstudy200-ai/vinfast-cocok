/**
 * Aturan & label prospek (PRD 5.4). Murni, aman untuk server & client.
 * `tingkat_minat` dihitung aturan kode di sini — LLM tidak pernah menentukan minat.
 */

export const KATEGORI_KERAGUAN = [
  "baterai",
  "charging_jarak",
  "purnajual_jual_kembali",
  "harga",
  "lainnya",
] as const;
export type KategoriKeraguan = (typeof KATEGORI_KERAGUAN)[number];

export const KATEGORI_LABEL: Record<KategoriKeraguan, string> = {
  baterai: "Baterai",
  charging_jarak: "Charging & jarak tempuh",
  purnajual_jual_kembali: "Purnajual & jual kembali",
  harga: "Harga",
  lainnya: "Lainnya",
};

export const TINGKAT_MINAT = ["rendah", "sedang", "tinggi"] as const;
export type TingkatMinat = (typeof TINGKAT_MINAT)[number];

export const TINGKAT_MINAT_LABEL: Record<TingkatMinat, string> = {
  rendah: "Rendah",
  sedang: "Sedang",
  tinggi: "Tinggi",
};

export const TINGKAT_MINAT_BADGE: Record<TingkatMinat, string> = {
  tinggi:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  sedang: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  rendah: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export const SUMBER_DATA = ["chat", "rekomendasi", "booking", "permintaan_sales"] as const;
export type SumberData = (typeof SUMBER_DATA)[number];

export const SUMBER_DATA_LABEL: Record<SumberData, string> = {
  chat: "Chat ber-consent",
  rekomendasi: "Rekomendasi",
  booking: "Booking",
  permintaan_sales: "Permintaan dihubungi sales",
};

export const CONCERN_STATUS_LABEL = {
  terklasifikasi: "Terklasifikasi",
  gagal: "Belum terklasifikasi",
} as const;

/**
 * Aturan deterministik tingkat minat (PRD 5.4), dievaluasi berurutan:
 * 1. `tinggi` bila ada booking berstatus `diajukan`, `dikonfirmasi`, atau `selesai`;
 * 2. `sedang` bila tidak tinggi dan ada minimal satu baris `sales_requests` (status apa pun);
 * 3. `rendah` selain itu.
 * Rekomendasi dan chat TIDAK memengaruhi tingkat minat.
 */
export function hitungTingkatMinat(params: {
  statusBooking: readonly string[];
  punyaSalesRequest: boolean;
}): TingkatMinat {
  const adaBookingAktifAtauSelesai = params.statusBooking.some(
    (status) => status === "diajukan" || status === "dikonfirmasi" || status === "selesai",
  );
  if (adaBookingAktifAtauSelesai) return "tinggi";
  if (params.punyaSalesRequest) return "sedang";
  return "rendah";
}

/** Peringkat urutan daftar prospek: tinggi → sedang → rendah → belum terklasifikasi. */
export function prioritasTingkatMinat(tingkat: TingkatMinat | null | undefined): number {
  switch (tingkat) {
    case "tinggi":
      return 0;
    case "sedang":
      return 1;
    case "rendah":
      return 2;
    default:
      return 3;
  }
}

export function isKategoriKeraguan(value: unknown): value is KategoriKeraguan {
  return typeof value === "string" && (KATEGORI_KERAGUAN as readonly string[]).includes(value);
}

export function isTingkatMinat(value: unknown): value is TingkatMinat {
  return typeof value === "string" && (TINGKAT_MINAT as readonly string[]).includes(value);
}

export function isSumberData(value: unknown): value is SumberData {
  return typeof value === "string" && (SUMBER_DATA as readonly string[]).includes(value);
}
