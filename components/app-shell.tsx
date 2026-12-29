import Image from "next/image";
import type { ReactNode } from "react";
import { type AppRole } from "@/lib/auth/roles";
import type { Profile } from "@/lib/auth/types";
import { getUnreadNotificationCount } from "@/lib/notifications";
import { NavLinks } from "./nav-links";
import { SiteHeader } from "./site-header";

/**
 * Kerangka halaman terproteksi.
 * - Header aplikasi tampil di atas konten (mode overlay di halaman pembeli
 *   dengan hero video, mode sticky material di sales/admin).
 * - Sales & admin memakai sidebar navigasi di sisi kiri (desktop) dan bar
 *   navigasi ringkas di bawah header pada layar kecil.
 * - Pembeli tidak memakai menu terpisah; seluruh fitur ada di satu halaman.
 */
export async function AppShell({
  role,
  profile,
  children,
  overlayHeader = false,
}: {
  role: AppRole;
  profile: Profile;
  children: ReactNode;
  overlayHeader?: boolean;
}) {
  const pakaiSidebar = role === "sales" || role === "admin";
  const initialUnread =
    role === "admin" ? 0 : await getUnreadNotificationCount(profile.id);

  return (
    <div className="relative flex min-h-screen flex-col bg-paper text-ink">
      <SiteHeader role={role} overlay={overlayHeader} initialUnread={initialUnread} />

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

          <main
            className={
              overlayHeader
                ? "w-full flex-1"
                : "mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
            }
          >
            {children}
          </main>
        </div>
      </div>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto grid w-full max-w-6xl gap-2 px-4 py-5 text-xs leading-5 text-zinc-500 sm:grid-cols-2 sm:px-6 lg:px-8">
          <div>
            <Image
              src="/images/vinfast/vinfast-logo.png"
              alt="VinFast Cocok"
              width={106}
              height={24}
              className="mb-2 h-6 w-auto"
            />
            <p>
              VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi resmi
              VinFast. VinFast adalah merek milik VinFast Auto.
            </p>
          </div>
          <p className="sm:text-right">
            Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian. Skor
            adalah indeks kecocokan berbasis aturan, bukan prediksi atau probabilitas.
          </p>
        </div>
      </footer>
    </div>
  );
}
