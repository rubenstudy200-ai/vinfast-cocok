import type { Metadata } from "next";
import { ProfileForm } from "@/components/profile/profile-form";
import { ROLE_LABEL } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profil — VinFast Cocok" };

export default async function ProfilPage() {
  const current = await requireRole(["pembeli"]);

  // Nama dealer bersifat read-only (pembeli normalnya tidak punya dealer_id).
  let dealerName: string | null = null;
  if (current.profile.dealer_id) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("dealers")
      .select("nama")
      .eq("id", current.profile.dealer_id)
      .maybeSingle();
    dealerName = (data?.nama as string | undefined) ?? null;
  }

  return (
    <section className="mx-auto max-w-2xl">
      <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
        Akun saya
      </p>
      <h1 className="mt-3 font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink dark:text-zinc-100 sm:text-4xl">
        Profil
      </h1>
      <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Perbarui nama dan nomor telepon Anda. Role dan dealer hanya dapat diubah
        oleh admin.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">Email</p>
          <p className="mt-0.5 truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {current.profile.email}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">Role</p>
          <p className="mt-0.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {ROLE_LABEL[current.profile.role]}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500">Dealer</p>
          <p className="mt-0.5 truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {dealerName ?? "—"}
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <ProfileForm nama={current.profile.nama} telepon={current.profile.telepon} />
      </div>

      <p className="mt-4 text-xs leading-5 text-zinc-500">
        Persetujuan dihubungi sales diberikan terpisah saat booking atau meminta
        dihubungi sales, dan tidak dapat diaktifkan hanya dari halaman profil.
      </p>
    </section>
  );
}
