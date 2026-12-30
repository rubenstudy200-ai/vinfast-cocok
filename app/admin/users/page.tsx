import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-ui";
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
    <section className="mx-auto max-w-6xl space-y-5">
      <AdminPageHeader
        title="Kelola pengguna & role"
        description="Ubah role pengguna antara calon pembeli, sales dealer, dan admin. Sales wajib terhubung ke dealer. Server menolak penurunan admin terakhir. Data pengguna adalah data dummy."
      />
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          Gagal memuat data pengguna/dealer. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <UsersManager users={users} dealers={dealers} />
      )}
    </section>
  );
}
