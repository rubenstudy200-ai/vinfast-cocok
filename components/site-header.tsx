"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { keluarAction } from "@/app/(auth)/actions";
import type { AppRole } from "@/lib/auth/roles";
import { INBOX_OPEN_EVENT } from "@/lib/inbox-event";
import { LOGIN_OPEN_EVENT } from "@/lib/login-event";
import { NavIcon } from "./nav-icons";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/lib/notifications-event";

/**
 * Header aplikasi.
 * - Mode overlay (halaman pembeli dengan hero video): `absolute` di atas hero
 *   dengan gradasi hitam, ikut tergulir bersama hero (tidak menempel saat scroll).
 * - Mode biasa (sales/admin): sticky material putih.
 */
export function SiteHeader({
  role,
  overlay = false,
  initialUnread = 0,
}: {
  /** null = tamu (belum login) di halaman publik pembeli. */
  role: AppRole | null;
  overlay?: boolean;
  initialUnread?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const homeHref =
    role === "pembeli" || role === null
      ? "/"
      : role === "sales"
        ? "/sales/prospek"
        : "/admin";
  const tampilMenuPembeli = role === "pembeli" || role === null;
  const menuPembeli = [
    { href: "/rekomendasi", label: "Rekomendasi" },
    { href: "/simulasi-biaya", label: "Simulasi Biaya" },
    { href: "/booking", label: "Booking Test Drive" },
  ];

  const [unread, setUnread] = useState(initialUnread);
  const [prevInitial, setPrevInitial] = useState(initialUnread);
  if (prevInitial !== initialUnread) {
    setPrevInitial(initialUnread);
    setUnread(initialUnread);
  }

  // Badge inbox pembeli: poll ringan 30 dtk + event saat notifikasi berubah.
  useEffect(() => {
    if (role !== "pembeli") return;
    let active = true;

    async function fetchUnread() {
      try {
        const res = await fetch("/api/notifications/unread-count", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as { unread?: number };
        if (active && typeof data.unread === "number") setUnread(data.unread);
      } catch {
        // Gagal sesaat tidak perlu mengganggu header; coba lagi 30 dtk.
      }
    }

    void fetchUnread();
    const timer = window.setInterval(() => void fetchUnread(), 30_000);
    const onChange = () => void fetchUnread();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onChange);
    };
  }, [role]);

  function bukaInbox() {
    const ev = new CustomEvent(INBOX_OPEN_EVENT, { cancelable: true });
    const tidakDicegah = window.dispatchEvent(ev);
    if (tidakDicegah) {
      // Halaman tanpa panel inbox (mis. detail booking): buka lewat halaman utama.
      router.push("/?inbox=1");
    }
  }

  return (
    <header
      className={`${
        overlay ? "absolute" : "sticky"
      } inset-x-0 top-0 z-40 ${
        overlay
          ? "bg-[linear-gradient(to_bottom,rgba(0,0,0,0.82)_0%,rgba(0,0,0,0.66)_18%,rgba(0,0,0,0.46)_38%,rgba(0,0,0,0.26)_58%,rgba(0,0,0,0.1)_78%,rgba(0,0,0,0.02)_92%,rgba(0,0,0,0)_100%)] text-white"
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

        {tampilMenuPembeli ? (
          <nav
            aria-label="Menu utama"
            className="ml-4 hidden items-center gap-1 md:flex lg:ml-8"
          >
            {menuPembeli.map((item) => {
              const aktif = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={aktif ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                    overlay
                      ? aktif
                        ? "bg-white/15 text-white"
                        : "text-white/85 hover:bg-white/10 hover:text-white"
                      : aktif
                        ? "bg-ink/[0.06] text-ink"
                        : "text-zinc-600 hover:bg-ink/[0.04] hover:text-ink"
                  }`}
                >
                  <NavIcon href={item.href} className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : null}

        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          {role === "pembeli" ? (
            <button
              type="button"
              onClick={bukaInbox}
              aria-label={
                unread > 0
                  ? `Buka inbox, ${unread} notifikasi belum dibaca`
                  : "Buka inbox"
              }
              title="Inbox: notifikasi & booking saya"
              className={`relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                overlay
                  ? "border-white/35 bg-black/25 text-white hover:bg-black/45"
                  : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
                <path
                  d="M4 13.5 6.2 6.8A2 2 0 0 1 8.1 5.4h7.8a2 2 0 0 1 1.9 1.4L20 13.5v3.6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3.6Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 13.5h4.2l1.3 2h5l1.3-2H20"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
              {unread > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1d4ed8] px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white/80"
                >
                  {unread > 99 ? "99+" : unread}
                </span>
              ) : null}
            </button>
          ) : null}
          {role === null ? (
            <button
              type="button"
              onClick={() => {
                const ev = new CustomEvent(LOGIN_OPEN_EVENT, { cancelable: true });
                if (window.dispatchEvent(ev)) router.push("/masuk");
              }}
              className={
                overlay
                  ? "inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg border border-white/40 bg-white px-4 text-sm font-semibold text-ink transition-colors hover:bg-white/90"
                  : "vf-btn vf-btn-primary !min-h-[44px] !px-4 !text-sm"
              }
            >
              Masuk
            </button>
          ) : (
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
          )}
        </div>
      </div>

      {tampilMenuPembeli ? (
        <nav
          aria-label="Menu utama"
          className={`flex items-center gap-1 overflow-x-auto px-3 pb-2 md:hidden ${
            overlay ? "border-t border-white/15 pt-1.5" : "border-t border-zinc-200 pt-1.5"
          }`}
        >
          {menuPembeli.map((item) => {
            const aktif = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={aktif ? "page" : undefined}
                className={`inline-flex min-h-[40px] shrink-0 items-center rounded-lg px-2.5 text-[13px] font-medium transition-colors ${
                  overlay
                    ? aktif
                      ? "bg-white/15 text-white"
                      : "text-white/85 hover:bg-white/10 hover:text-white"
                    : aktif
                      ? "bg-ink/[0.06] text-ink"
                      : "text-zinc-600 hover:bg-ink/[0.04] hover:text-ink"
                }`}
              >
                <NavIcon href={item.href} className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </header>
  );
}
