import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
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
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Selalu akses cookies agar halaman tidak di-prerender statis saat build tanpa
  // env (status login hanya diketahui per request).
  await cookies();
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  // getClaims memverifikasi JWT secara lokal (tanpa round-trip ke Auth server)
  // bila proyek memakai signing key asimetris; jika tidak, otomatis jatuh ke
  // verifikasi jaringan seperti getUser().
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (claimsError || !userId) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, nama, email, telepon, role, dealer_id")
    .eq("id", userId)
    .maybeSingle();

  if (profileError || !profile || !isAppRole(profile.role)) return null;

  return {
    userId: userId,
    profile: {
      id: profile.id as string,
      nama: profile.nama as string,
      email: profile.email as string,
      telepon: (profile.telepon as string | null) ?? null,
      role: profile.role,
      dealer_id: (profile.dealer_id as string | null) ?? null,
    },
  };
});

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
    const next = currentPath ? `&next=${encodeURIComponent(currentPath)}` : "";
    redirect(`/?login=1${next}`);
  }

  if (!allowed.includes(current.profile.role)) {
    redirect(homeForRole(current.profile.role));
  }

  return current;
}
