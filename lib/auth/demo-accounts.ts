import type { AppRole } from "./roles";

/**
 * Daftar akun demo untuk tombol "Masuk cepat" di halaman /masuk.
 * Password TIDAK disimpan di sini — hanya nama variabel env yang dibaca
 * server saat tombol ditekan (lihat masukDemoAction).
 */
export type DemoAccountId =
  | "admin"
  | "sales1"
  | "sales2"
  | "pembeli1"
  | "pembeli2"
  | "pembeli3";

export type DemoAccount = {
  id: DemoAccountId;
  role: AppRole;
  label: string;
  email: string;
  /** Nama env var server yang berisi password akun demo ini. */
  envKey:
    | "DEMO_ADMIN_PASSWORD"
    | "DEMO_SALES1_PASSWORD"
    | "DEMO_SALES2_PASSWORD"
    | "DEMO_PEMBELI_PASSWORD";
  description: string;
};

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    id: "admin",
    role: "admin",
    label: "Admin",
    email: "admin@demo.local",
    envKey: "DEMO_ADMIN_PASSWORD",
    description: "Dashboard KPI, CRUD model/dealer/dokumen, kelola pengguna.",
  },
  {
    id: "sales1",
    role: "sales",
    label: "Sales Dealer A",
    email: "sales1@demo.local",
    envKey: "DEMO_SALES1_PASSWORD",
    description: "Prospek & booking Dealer Simulasi Jakarta Selatan.",
  },
  {
    id: "sales2",
    role: "sales",
    label: "Sales Dealer B",
    email: "sales2@demo.local",
    envKey: "DEMO_SALES2_PASSWORD",
    description: "Prospek & booking Dealer Simulasi Jakarta Barat.",
  },
  {
    id: "pembeli1",
    role: "pembeli",
    label: "Pembeli Demo 1",
    email: "pembeli1@demo.local",
    envKey: "DEMO_PEMBELI_PASSWORD",
    description: "Prospek minat tinggi (booking diajukan, chat baterai).",
  },
  {
    id: "pembeli2",
    role: "pembeli",
    label: "Pembeli Demo 2",
    email: "pembeli2@demo.local",
    envKey: "DEMO_PEMBELI_PASSWORD",
    description: "Prospek minat sedang (permintaan sales ke Dealer B).",
  },
  {
    id: "pembeli3",
    role: "pembeli",
    label: "Pembeli Demo 3",
    email: "pembeli3@demo.local",
    envKey: "DEMO_PEMBELI_PASSWORD",
    description: "Pengguna dengan rekomendasi + chat (minat rendah).",
  },
];

export function getDemoAccount(id: string | null | undefined): DemoAccount | null {
  if (!id) return null;
  return DEMO_ACCOUNTS.find((account) => account.id === id) ?? null;
}

/** Baca password akun demo dari environment server (trim); null bila belum diisi. */
export function getDemoPassword(
  account: DemoAccount,
  env: Record<string, string | undefined> = process.env,
): string | null {
  const value = env[account.envKey]?.trim();
  return value ? value : null;
}
