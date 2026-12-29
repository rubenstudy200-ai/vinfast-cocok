import type { Metadata } from "next";
import {
  UsersManager,
  type AdminDealerOption,
  type AdminUserRow,
} from "@/components/admin/users-manager";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Kelola Pengguna — Admin VinFast Cocok" };

export default async function AdminUsersPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const [usersRes, dealersRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, nama, email, telepon, role, dealer_id")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("dealers").select("id, nama, kota, aktif").order("nama", { ascending: true }),
  ]);

  const users = (usersRes.data ?? []) as unknown as AdminUserRow[];
  const dealers = (dealersRes.data ?? []) as unknown as AdminDealerOption[];
  const error = usersRes.error ?? dealersRes.error;

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Halaman admin
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl">
          Kelola pengguna &amp; role
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Ubah role pengguna antara calon pembeli, sales dealer, dan admin. Sales wajib terhubung
          ke dealer. Server menolak penurunan admin terakhir. Data pengguna adalah data dummy.
        </p>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          Gagal memuat data pengguna/dealer. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <UsersManager users={users} dealers={dealers} />
      )}
    </section>
  );
}
