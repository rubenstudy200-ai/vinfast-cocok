"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { keluarAction } from "@/app/(auth)/actions";
import { ROLE_LABEL, type AppRole } from "@/lib/auth/roles";
import type { Profile } from "@/lib/auth/types";

/**
 * Header aplikasi.
 * - Mode overlay (halaman pembeli dengan hero video): transparan di atas hero,
 *   berubah menjadi material putih translusen saat halaman digulir.
 * - Mode biasa (sales/admin): sticky material putih.
 */
export function SiteHeader({
  role,
  profile,
  overlay = false,
}: {
  role: AppRole;
  profile: Profile;
  overlay?: boolean;
}) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  const transparan = overlay && !scrolled;
  const homeHref =
    role === "pembeli" ? "/" : role === "sales" ? "/sales/prospek" : "/admin";

  return (
    <header
      className={`${
        overlay ? "fixed" : "sticky"
      } inset-x-0 top-0 z-40 transition-colors duration-200 ${
        transparan
          ? "border-b border-transparent bg-transparent text-white"
          : "vf-material border-b border-zinc-200/80 text-ink"
      }`}
    >
      <div className="flex h-16 items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          href={homeHref}
          className={`flex shrink-0 items-center gap-2 text-base font-bold tracking-tight ${
            transparan ? "text-white" : "text-ink"
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-2.5 w-2.5 rounded-sm ${
              transparan ? "bg-white" : "bg-[#1d4ed8]"
            }`}
          />
          VinFast Cocok
        </Link>

        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <span
            className={`hidden max-w-[180px] truncate text-sm md:inline ${
              transparan ? "text-white/85" : "text-zinc-600"
            }`}
          >
            {profile.nama}
          </span>
          <span
            className={`hidden rounded-md border px-2 py-1 text-xs font-medium sm:inline ${
              transparan
                ? "border-white/30 bg-black/25 text-white"
                : "border-zinc-200 bg-zinc-50 text-zinc-600"
            }`}
          >
            {ROLE_LABEL[role]}
          </span>
          <form action={keluarAction}>
            <button
              type="submit"
              className={`inline-flex min-h-[44px] items-center rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                transparan
                  ? "vf-material-dark border-white/35 text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              Keluar
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
