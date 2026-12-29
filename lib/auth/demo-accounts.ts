import type { AppRole } from "./roles";

/**
 * Daftar akun demo untuk tombol "Masuk cepat" di halaman /masuk.
 * Hanya 3 akun yang ditampilkan: admin, sales, dan customer (pembeli).
 * Password TIDAK disimpan di sini — hanya nama variabel env yang dibaca
 * server saat tombol ditekan (lihat masukDemoAction).
 */
export type DemoAccountId = "admin" | "sales1" | "pembeli1";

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
    label: "Sales",
    email: "sales1@demo.local",
    envKey: "DEMO_SALES1_PASSWORD",
    description: "Prospek & booking Dealer Simulasi Jakarta Selatan.",
  },
  {
    id: "pembeli1",
    role: "pembeli",
    label: "Customer",
    email: "pembeli1@demo.local",
    envKey: "DEMO_PEMBELI_PASSWORD",
    description: "Rekomendasi, booking test drive, simulasi biaya, dan chatbot.",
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
