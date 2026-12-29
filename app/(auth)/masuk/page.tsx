import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { homeForRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Masuk — VinFast Cocok" };

type SearchParams = {
  next?: string | string[];
  error?: string | string[];
  daftar?: string | string[];
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const current = await getCurrentUser();
  if (current) {
    redirect(homeForRole(current.profile.role));
  }

  const params = await searchParams;
  const next = first(params.next);
  const error = first(params.error);
  const daftar = first(params.daftar);

  let banner: { tone: "info" | "warning"; text: string } | null = null;
  if (error === "konfigurasi") {
    banner = {
      tone: "warning",
      text: "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env, lalu jalankan ulang aplikasi.",
    };
  } else if (error === "profil") {
    banner = {
      tone: "warning",
      text: "Akun Anda belum memiliki profil di database. Pastikan migrasi Supabase sudah dijalankan, lalu hubungi admin.",
    };
  } else if (daftar === "cek-email") {
    banner = {
      tone: "info",
      text: "Pendaftaran berhasil. Cek email Anda untuk konfirmasi, lalu masuk di halaman ini.",
    };
  }

  return (
    <AuthShell
      title="Masuk"
      subtitle="Gunakan akun yang sudah terdaftar. Role Anda (pembeli, sales, atau admin) menentukan halaman yang dapat diakses."
    >
      {banner ? (
        <p
          role={banner.tone === "warning" ? "alert" : "status"}
          className={
            banner.tone === "warning"
              ? "mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
              : "mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
          }
        >
          {banner.text}
        </p>
      ) : null}
      <LoginForm next={next} />
    </AuthShell>
  );
}
