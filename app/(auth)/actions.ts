"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDemoAccount, getDemoPassword } from "@/lib/auth/demo-accounts";
import { loginSchema, registerSchema } from "@/lib/auth/schemas";
import { isAppRole, isSupabaseConfigured, type AuthActionState } from "@/lib/auth/types";
import { homeForRole, safeNextPath } from "@/lib/auth/roles";

export async function masukAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env." };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: "Email atau password salah." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError || !profile || !isAppRole(profile.role)) {
    await supabase.auth.signOut();
    return {
      error:
        "Profil pengguna belum tersedia di database. Jalankan migrasi/seed Supabase terlebih dahulu.",
    };
  }

  const next = formData.get("next");
  const tujuan = safeNextPath(profile.role, typeof next === "string" ? next : null);
  redirect(tujuan);
}

/**
 * Masuk cepat sebagai akun demo (tombol di /masuk). Password akun demo dibaca
 * HANYA di server dari env DEMO_*_PASSWORD; browser tidak pernah menerima
 * password. Validasi akun tetap memakai Supabase Auth seperti login biasa.
 */
export async function masukDemoAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      error:
        "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.",
    };
  }

  const accountId = formData.get("accountId");
  const account = getDemoAccount(typeof accountId === "string" ? accountId : null);
  if (!account) {
    return { error: "Akun demo tidak dikenal." };
  }

  const password = getDemoPassword(account);
  if (!password) {
    return {
      error: `Akun demo ${account.label} belum tersedia di server ini (${account.envKey} belum diisi).`,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: account.email,
    password,
  });

  if (error || !data.user) {
    return {
      error: `Gagal masuk sebagai ${account.label}. Pastikan data demo sudah di-seed dan ${account.envKey} di server sama dengan password saat seed.`,
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError || !profile || !isAppRole(profile.role)) {
    await supabase.auth.signOut();
    return {
      error:
        "Profil pengguna belum tersedia di database. Jalankan migrasi/seed Supabase terlebih dahulu.",
    };
  }

  const next = formData.get("next");
  const tujuan = safeNextPath(profile.role, typeof next === "string" ? next : null);
  redirect(tujuan);
}

export async function daftarAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { error: "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env." };
  }

  const parsed = registerSchema.safeParse({
    nama: formData.get("nama"),
    email: formData.get("email"),
    password: formData.get("password"),
    konfirmasi: formData.get("konfirmasi"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { nama: parsed.data.nama },
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/masuk`,
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    redirect(homeForRole("pembeli"));
  }

  redirect("/masuk?daftar=cek-email");
}

export async function keluarAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/masuk");
}
