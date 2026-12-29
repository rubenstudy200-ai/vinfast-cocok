import Link from "next/link";
import type { ReactNode } from "react";
import { keluarAction } from "@/app/(auth)/actions";
import { ROLE_LABEL, type AppRole } from "@/lib/auth/roles";
import type { Profile } from "@/lib/auth/types";
import { getUnreadNotificationCount } from "@/lib/notifications";
import { NavLinks } from "./nav-links";

/**
 * Kerangka halaman terproteksi: header dengan identitas + navigasi per role,
 * tombol keluar, konten, dan footer disclaimer merek & AI.
 */
export async function AppShell({
  role,
  profile,
  children,
}: {
  role: AppRole;
  profile: Profile;
  children: ReactNode;
}) {
  // Badge awal notifikasi belum dibaca (hanya role yang punya halaman /notifikasi).
  const initialUnread =
    role === "pembeli" || role === "sales"
      ? await getUnreadNotificationCount(profile.id)
      : 0;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/"
              className="shrink-0 text-lg font-semibold tracking-tight text-emerald-800 dark:text-emerald-400"
            >
              VinFast Cocok
            </Link>
            <span className="hidden truncate text-sm text-zinc-500 sm:inline dark:text-zinc-400">
              {profile.nama}
            </span>
            <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {ROLE_LABEL[role]}
            </span>
          </div>
          <form action={keluarAction}>
            <button
              type="submit"
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Keluar
            </button>
          </form>
          <div className="w-full border-t border-zinc-100 pt-2 dark:border-zinc-800 sm:border-0 sm:pt-0">
            <NavLinks role={role} initialUnread={initialUnread} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-zinc-200 bg-white px-4 py-4 text-xs leading-5 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-1">
          <p>
            VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi
            resmi VinFast. VinFast adalah merek milik VinFast Auto.
          </p>
          <p>
            Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian.
            Skor adalah indeks kecocokan berbasis aturan, bukan prediksi atau
            probabilitas.
          </p>
        </div>
      </footer>
    </div>
  );
}
