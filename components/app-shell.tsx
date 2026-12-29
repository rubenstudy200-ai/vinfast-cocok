import type { ReactNode } from "react";
import { LoginModal } from "@/components/auth/login-modal";
import {
  DEMO_ACCOUNTS,
  getDemoPassword,
  type DemoAccountId,
} from "@/lib/auth/demo-accounts";
import { type AppRole } from "@/lib/auth/roles";
import type { Profile } from "@/lib/auth/types";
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
  children,
  overlayHeader = false,
  loginOpen = false,
  loginNext,
}: {
  /** null = tamu (belum login) di halaman publik pembeli. */
  role: AppRole | null;
  profile?: Profile | null;
  children: ReactNode;
  overlayHeader?: boolean;
  /** Pop-up login awal (dipakai saat redirect dari halaman terproteksi: /?login=1&next=...). */
  loginOpen?: boolean;
  loginNext?: string;
}) {
  const demoAvailability: Partial<Record<DemoAccountId, boolean>> = {};
  if (role === null) {
    for (const account of DEMO_ACCOUNTS) {
      demoAvailability[account.id] = Boolean(getDemoPassword(account));
    }
  }
  const pakaiSidebar = role === "sales" || role === "admin";
  // Badge notifikasi diisi di client (SiteHeader/NavLinks) agar shell tidak
  // menunggu query tambahan sebelum halaman dirender.
  const initialUnread = 0;

  return (
    <div className="relative flex min-h-screen flex-col bg-paper text-ink">
      <SiteHeader role={role} overlay={overlayHeader} initialUnread={initialUnread} />
      {role === null ? (
        <LoginModal
          availability={demoAvailability}
          next={loginNext}
          initialOpen={loginOpen}
        />
      ) : null}

      <div className="flex flex-1">
        {pakaiSidebar && role ? (
          <aside className="hidden w-56 shrink-0 border-r border-zinc-200 bg-white lg:block">
            <div className="sticky top-16 p-3">
              <NavLinks role={role} variant="sidebar" initialUnread={initialUnread} />
            </div>
          </aside>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          {pakaiSidebar && role ? (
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

    </div>
  );
}
