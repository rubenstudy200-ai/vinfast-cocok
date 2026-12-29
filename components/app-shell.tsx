import Link from "next/link";
import type { ReactNode } from "react";
import { keluarAction } from "@/app/(auth)/actions";
import { ROLE_LABEL, type AppRole } from "@/lib/auth/roles";
import type { Profile } from "@/lib/auth/types";
import { getUnreadNotificationCount } from "@/lib/notifications";
import { NavLinks } from "./nav-links";

/**
 * Kerangka halaman terproteksi.
 * - Header bersih tanpa menu (menu heading dihapus).
 * - Sales & admin memakai sidebar navigasi di sisi kiri (desktop) dan bar
 *   navigasi ringkas di bawah header pada layar kecil.
 * - Pembeli tidak memakai menu terpisah; seluruh fitur ada di satu halaman.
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
  const pakaiSidebar = role === "sales" || role === "admin";
  const initialUnread =
    role === "sales" ? await getUnreadNotificationCount(profile.id) : 0;

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="vf-material sticky top-0 z-30 border-b border-zinc-200/80">
        <div className="flex h-16 items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
          <Link
            href={role === "pembeli" ? "/" : role === "sales" ? "/sales/prospek" : "/admin"}
            className="flex shrink-0 items-center gap-2 text-base font-bold tracking-tight text-ink"
          >
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-sm bg-[#1d4ed8]"
            />
            VinFast Cocok
          </Link>

          <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="hidden max-w-[180px] truncate text-sm text-zinc-600 md:inline">
              {profile.nama}
            </span>
            <span className="hidden rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-600 sm:inline">
              {ROLE_LABEL[role]}
            </span>
            <form action={keluarAction}>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50"
              >
                Keluar
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {pakaiSidebar ? (
          <aside className="hidden w-56 shrink-0 border-r border-zinc-200 bg-white lg:block">
            <div className="sticky top-16 p-3">
              <NavLinks role={role} variant="sidebar" initialUnread={initialUnread} />
            </div>
          </aside>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          {pakaiSidebar ? (
            <div className="border-b border-zinc-200 bg-white lg:hidden">
              <NavLinks role={role} variant="mobile" initialUnread={initialUnread} />
            </div>
          ) : null}

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </main>
        </div>
      </div>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-2 px-4 py-5 text-xs leading-5 text-zinc-500 sm:grid-cols-2 sm:px-6 lg:px-8">
          <p>
            VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi resmi
            VinFast. VinFast adalah merek milik VinFast Auto.
          </p>
          <p className="sm:text-right">
            Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian. Skor
            adalah indeks kecocokan berbasis aturan, bukan prediksi atau probabilitas.
          </p>
        </div>
      </footer>
    </div>
  );
}
