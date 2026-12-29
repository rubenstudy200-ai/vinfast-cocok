import type { AppRole } from "./roles";

export type Profile = {
  id: string;
  nama: string;
  email: string;
  telepon: string | null;
  role: AppRole;
  dealer_id: string | null;
};

export type AuthActionState = {
  error?: string;
  success?: string;
};

export function isAppRole(value: unknown): value is AppRole {
  return value === "pembeli" || value === "sales" || value === "admin";
}

/** Apakah env publik Supabase sudah diisi (tanpa melempar error). */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  );
}
