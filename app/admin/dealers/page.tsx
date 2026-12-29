import type { Metadata } from "next";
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
    <section className="mx-auto max-w-5xl space-y-5">
      <div>
        <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
          Halaman admin
        </p>
        <h1 className="mt-3 font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink dark:text-zinc-100 sm:text-4xl">
          Kelola dealer
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Kelola dealer resmi atau dummy berlabel simulasi beserta kota, kontak, dan jam operasional
          (dasar slot booking test drive). Nonaktifkan dealer alih-alih menghapus agar riwayat
          booking tetap utuh.
        </p>
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          Gagal memuat data dealer. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <DealersManager dealers={dealers} />
      )}
    </section>
  );
}
