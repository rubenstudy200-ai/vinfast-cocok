import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { DealersManager, type AdminDealerRow } from "@/components/admin/dealers-manager";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Kelola Dealer — Admin VinFast Cocok" };

export default async function AdminDealersPage() {
  await requireRole(["admin"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("dealers")
    .select("id, nama, kota, alamat, telepon, jam_buka, jam_tutup, aktif, sumber")
    .order("nama", { ascending: true });

  const dealers = (data ?? []) as unknown as AdminDealerRow[];

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <AdminPageHeader
        title="Kelola dealer"
        description="Kelola dealer sampel resmi beserta kota, kontak, sumber data, dan jam operasional (dasar slot booking test drive). Nonaktifkan dealer alih-alih menghapus agar riwayat booking tetap utuh."
      />
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-100 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          Gagal memuat data dealer. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <DealersManager dealers={dealers} />
      )}
    </section>
  );
}
