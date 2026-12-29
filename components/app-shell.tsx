import Link from "next/link";
import type { ReactNode } from "react";
import { keluarAction } from "@/app/(auth)/actions";
import { ROLE_LABEL, type AppRole } from "@/lib/auth/roles";
import type { Profile } from "@/lib/auth/types";
import { getUnreadNotificationCount } from "@/lib/notifications";
import { NavLinks } from "./nav-links";

function inisial(nama: string): string {
  const parts = nama
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "VF";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Kerangka halaman terproteksi: header ink dengan identitas + navigasi per
 * role, tombol keluar, konten, dan footer disclaimer merek & AI.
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
    <div className="flex min-h-screen flex-col bg-paper text-ink dark:bg-zinc-950 dark:text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-ink/95 text-paper backdrop-blur supports-[backdrop-filter]:bg-ink/90">
        <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-x-4 px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 min-w-0 flex-1 items-center gap-3 sm:gap-4">
            <Link href="/" className="flex shrink-0 items-baseline gap-2">
              <span className="font-display text-lg font-semibold uppercase tracking-[0.08em] text-white">
                VinFast
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-400">
                Cocok
              </span>
            </Link>
            <span className="hidden h-4 w-px bg-white/15 md:block" />
            <span className="hidden truncate text-xs text-zinc-400 md:inline">
              {profile.nama}
            </span>
            <span className="shrink-0 rounded-sm border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-300">
              {ROLE_LABEL[role]}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="hidden h-8 w-8 items-center justify-center rounded-sm border border-white/15 bg-white/5 text-[11px] font-semibold tracking-wide text-white sm:flex"
            >
              {inisial(profile.nama)}
            </span>
            <form action={keluarAction}>
              <button
                type="submit"
                className="rounded-sm border border-white/20 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-200 transition-colors duration-150 hover:border-white/60 hover:bg-white/10 hover:text-white active:scale-[0.98]"
              >
                Keluar
              </button>
            </form>
          </div>

          <div className="w-full border-t border-white/10">
            <NavLinks role={role} initialUnread={initialUnread} />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {children}
      </main>

      <footer className="border-t border-white/10 bg-ink text-zinc-400">
        <div className="mx-auto grid w-full max-w-[1320px] gap-4 px-4 py-6 text-xs leading-5 sm:grid-cols-2 sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-white">
              VinFast Cocok
            </p>
            <p className="mt-1 max-w-md">
              Proyek kuliah UAS AI dalam Bisnis, bukan aplikasi resmi VinFast. VinFast
              adalah merek milik VinFast Auto.
            </p>
          </div>
          <div className="sm:text-right">
            <p className="max-w-md sm:ml-auto">
              Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian.
              Skor adalah indeks kecocokan berbasis aturan, bukan prediksi atau
              probabilitas.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
