import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  NotificationsClient,
  type NotificationItem,
} from "@/components/notifications/notifications-client";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Notifikasi — VinFast Cocok" };

export default async function NotifikasiPage() {
  const current = await requireRole(["pembeli", "sales"]);
  if (current.profile.role === "pembeli") {
    redirect("/#notifikasi");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id, tipe, judul, isi, link, dibaca, created_at")
    .eq("user_id", current.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  const initialItems = (data ?? []) as unknown as NotificationItem[];

  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-3xl font-medium uppercase leading-[1.02] tracking-[-0.01em] text-ink sm:text-4xl">
          Notifikasi
        </h1>
        <p className="mt-2 text-sm leading-6 text-zinc-600">
          Pemberitahuan booking baru dan permintaan dihubungi sales. Halaman ini menyegarkan
          diri otomatis setiap 30 detik.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          Gagal memuat notifikasi. Coba muat ulang halaman beberapa saat lagi.
        </p>
      ) : (
        <NotificationsClient initialItems={initialItems} />
      )}
    </section>
  );
}
