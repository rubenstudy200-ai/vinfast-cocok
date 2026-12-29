"use client";

import Link from "next/link";
import { keluarAction } from "@/app/(auth)/actions";
import type { AppRole } from "@/lib/auth/roles";

/**
 * Header aplikasi.
 * - Mode overlay (halaman pembeli dengan hero video): `absolute` di atas hero
 *   dengan gradasi hitam, ikut tergulir bersama hero (tidak menempel saat scroll).
 * - Mode biasa (sales/admin): sticky material putih.
 */
export function SiteHeader({
  role,
  overlay = false,
}: {
  role: AppRole;
  overlay?: boolean;
}) {
  const homeHref =
    role === "pembeli" ? "/" : role === "sales" ? "/sales/prospek" : "/admin";

  return (
    <header
      className={`${
        overlay ? "absolute" : "sticky"
      } inset-x-0 top-0 z-40 ${
        overlay
          ? "bg-[linear-gradient(to_bottom,rgba(0,0,0,0.78)_0%,rgba(0,0,0,0.42)_55%,rgba(0,0,0,0)_100%)] text-white"
          : "vf-material border-b border-zinc-200/80 text-ink"
      }`}
    >
      <div className="flex h-16 items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          href={homeHref}
          className={`flex shrink-0 items-center gap-2 text-base font-bold tracking-tight ${
            overlay ? "text-white" : "text-ink"
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-2.5 w-2.5 rounded-sm ${
              overlay ? "bg-white" : "bg-[#1d4ed8]"
            }`}
          />
          VinFast Cocok
        </Link>

        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          <form action={keluarAction}>
            <button
              type="submit"
              className={`inline-flex min-h-[44px] items-center rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                overlay
                  ? "border-white/35 bg-black/25 text-white hover:bg-black/45"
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
