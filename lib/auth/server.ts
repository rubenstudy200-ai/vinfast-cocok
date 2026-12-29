import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "./types";
import { isAppRole, isSupabaseConfigured } from "./types";
import { homeForRole, type AppRole } from "./roles";

export type CurrentUser = {
  userId: string;
  profile: Profile;
};

/**
 * Ambil user login + profil (role) dari server. Mengembalikan null bila belum
 * login, env belum diisi, atau profil belum ada.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Selalu akses cookies agar halaman tidak di-prerender statis saat build tanpa
  // env (status login hanya diketahui per request).
  await cookies();
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, nama, email, telepon, role, dealer_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile || !isAppRole(profile.role)) return null;

  return {
    userId: user.id,
    profile: {
      id: profile.id as string,
      nama: profile.nama as string,
      email: profile.email as string,
      telepon: (profile.telepon as string | null) ?? null,
      role: profile.role,
      dealer_id: (profile.dealer_id as string | null) ?? null,
    },
  };
}

/**
 * Guard server untuk layout/halaman: wajib login dan role termasuk `allowed`.
 * - Belum login → /masuk?next=...
 * - Role tidak diizinkan → diarahkan ke beranda role-nya sendiri.
 */
export async function requireRole(
  allowed: readonly AppRole[],
  currentPath?: string,
): Promise<CurrentUser> {
  if (!isSupabaseConfigured()) {
    redirect("/masuk?error=konfigurasi");
  }

  const current = await getCurrentUser();
  if (!current) {
    const next = currentPath ? `?next=${encodeURIComponent(currentPath)}` : "";
    redirect(`/masuk${next}`);
  }

  if (!allowed.includes(current.profile.role)) {
    redirect(homeForRole(current.profile.role));
  }

  return current;
}
