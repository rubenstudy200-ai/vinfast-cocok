"use client";

import Image from "next/image";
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
          aria-label="VinFast Cocok"
          className={`flex shrink-0 items-center gap-2 ${
            overlay ? "text-white" : "text-ink"
          }`}
        >
          <Image
            src="/images/vinfast/vinfast-logo.png"
            alt=""
            width={106}
            height={24}
            priority
            className={`h-6 w-auto sm:h-[26px] ${overlay ? "brightness-0 invert" : ""}`}
          />
          <span
            aria-hidden="true"
            className={`text-sm font-semibold tracking-tight ${
              overlay ? "text-white" : "text-ink"
            }`}
          >
            Cocok
          </span>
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
