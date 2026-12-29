import type { Metadata } from "next";
import {
  NotificationsClient,
  type NotificationItem,
} from "@/components/notifications/notifications-client";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notifikasi — VinFast Cocok" };

export default async function NotifikasiPage() {
  const current = await requireRole(["pembeli", "sales"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, tipe, judul, isi, link, dibaca, created_at")
    .eq("user_id", current.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  const initialItems = (data ?? []) as NotificationItem[];

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Halaman bersama
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl">
          Notifikasi
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Pemberitahuan perubahan status booking, booking baru untuk sales, dan permintaan dihubungi
          sales. Halaman ini menyegarkan diri otomatis setiap 30 detik.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          Gagal memuat notifikasi. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <NotificationsClient initialItems={initialItems} />
      )}
    </section>
  );
}
