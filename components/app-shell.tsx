import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { keluarAction } from "@/app/(auth)/actions";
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

function LogoStaff({ href }: { href: string }) {
  return (
    <Link href={href} aria-label="VinFast Cocok" className="inline-flex items-center gap-2 text-ink">
      <Image
        src="/images/vinfast/vinfast-logo.png"
        alt=""
        width={106}
        height={24}
        priority
        className="h-6 w-auto"
      />
      <span aria-hidden="true" className="text-sm font-semibold tracking-tight">
        Cocok
      </span>
    </Link>
  );
}

function TombolKeluar({ className = "" }: { className?: string }) {
  return (
    <form action={keluarAction} className={className}>
      <button
        type="submit"
        className="inline-flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-ink"
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-[18px] w-[18px] shrink-0">
          <path
            d="M14 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20H14M10 12h10m0 0-3.5-3.5M20 12l-3.5 3.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Keluar
      </button>
    </form>
  );
}

/**
 * Kerangka halaman terproteksi.
 * - Pembeli/tamu: header di atas konten (overlay di hero) + menu di header.
 * - Sales & admin: TANPA header atas; sidebar kiri berisi logo VinFast Cocok
 *   di paling atas, menu berikon di tengah, dan tombol Keluar di bawah.
 *   Di mobile: baris logo + tombol Keluar di atas, lalu subnav berikon di
 *   bawahnya (masih bagian dari sidebar, bukan header aplikasi).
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
  const pakaiSidebar = role === "sales" || role === "admin";

  // Badge notifikasi diisi di client (SiteHeader/NavLinks) agar shell tidak
  // menunggu query tambahan sebelum halaman dirender.
  const initialUnread = 0;

  if (pakaiSidebar && role) {
    const homeHref = role === "sales" ? "/sales/prospek" : "/admin";
    return (
      <div className="relative flex min-h-screen bg-paper text-ink">
        {/* Sidebar desktop: logo di atas, menu berikon di tengah, Keluar di bawah */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-56 lg:shrink-0 lg:flex-col lg:border-r lg:border-zinc-200 lg:bg-white">
          <div className="flex h-16 shrink-0 items-center border-b border-zinc-200 px-5">
            <LogoStaff href={homeHref} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <NavLinks role={role} variant="sidebar" initialUnread={initialUnread} />
          </div>
          <div className="shrink-0 border-t border-zinc-200 p-3">
            <TombolKeluar />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile: bagian atas sidebar (logo + Keluar) lalu subnav berikon */}
          <div className="border-b border-zinc-200 bg-white lg:hidden">
            <div className="flex h-16 items-center justify-between gap-3 px-4">
              <LogoStaff href={homeHref} />
              <TombolKeluar className="w-auto shrink-0 [&>button]:w-auto [&>button]:px-3.5" />
            </div>
            <div className="border-t border-zinc-200">
              <NavLinks role={role} variant="mobile" initialUnread={initialUnread} />
            </div>
          </div>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {children}
          </main>
        </div>
      </div>
    );
  }

  const demoAvailability: Partial<Record<DemoAccountId, boolean>> = {};
  if (role === null) {
    for (const account of DEMO_ACCOUNTS) {
      demoAvailability[account.id] = Boolean(getDemoPassword(account));
    }
  }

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
  );
}
