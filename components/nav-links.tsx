"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { AppRole } from "@/lib/auth/roles";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/lib/notifications-event";
import { NavIcon } from "./nav-icons";

export type NavItem = {
  href: string;
  label: string;
};

export const NAV_ITEMS: Record<AppRole, readonly NavItem[]> = {
  pembeli: [
    { href: "/rekomendasi", label: "Rekomendasi" },
    { href: "/simulasi-biaya", label: "Simulasi Biaya" },
    { href: "/booking", label: "Booking Test Drive" },
    { href: "/?inbox=1", label: "Inbox" },
  ],
  sales: [
    { href: "/sales/prospek", label: "Prospek" },
    { href: "/sales/booking", label: "Booking" },
    { href: "/notifikasi", label: "Notifikasi" },
  ],
  admin: [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/models", label: "Model" },
    { href: "/admin/dealers", label: "Dealer" },
    { href: "/admin/documents", label: "Dokumen" },
    { href: "/admin/users", label: "Pengguna" },
  ],
};

function isActive(pathname: string, href: string): boolean {
  if (href.includes("#")) return false;
  if (pathname === href) return true;
  return href !== "/admin" && pathname.startsWith(`${href}/`);
}

export function NavLinks({
  role,
  initialUnread = 0,
  variant = "sidebar",
}: {
  role: AppRole;
  initialUnread?: number;
  variant?: "sidebar" | "mobile";
}) {
  const pathname = usePathname();
  const items = NAV_ITEMS[role];
  const hasNotifications = items.some((item) => item.href === "/notifikasi");

  const [unread, setUnread] = useState(initialUnread);
  const [prevInitial, setPrevInitial] = useState(initialUnread);
  if (prevInitial !== initialUnread) {
    setPrevInitial(initialUnread);
    setUnread(initialUnread);
  }

  useEffect(() => {
    if (!hasNotifications) return;
    let active = true;

    async function fetchUnread() {
      try {
        const res = await fetch("/api/notifications/unread-count", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as { unread?: number };
        if (active && typeof data.unread === "number") setUnread(data.unread);
      } catch {
        // Gagal sesaat tidak perlu mengganggu navigasi; coba lagi 30 dtk.
      }
    }

    void fetchUnread();
    const timer = window.setInterval(() => {
      void fetchUnread();
    }, 30_000);
    const onChange = () => {
      void fetchUnread();
    };
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onChange);
    };
  }, [hasNotifications]);

  if (variant === "mobile") {
    return (
      <nav
        aria-label="Navigasi utama"
        className="flex items-center gap-0.5 overflow-x-auto px-2 py-1.5"
      >
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const showBadge = item.href === "/notifikasi" && unread > 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={showBadge ? `${item.label} (${unread} belum dibaca)` : undefined}
              className={
                active
                  ? "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-50 px-2.5 text-[13px] font-semibold text-blue-700"
                  : "inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-ink"
              }
            >
              <NavIcon href={item.href} className="h-4 w-4 shrink-0" />
              {item.label}
              {showBadge ? (
                <span className="rounded-md bg-blue-700 px-1.5 py-0.5 text-xs font-semibold leading-none text-white">
                  {unread > 99 ? "99+" : unread}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Navigasi utama" className="flex flex-col gap-1">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const showBadge = item.href === "/notifikasi" && unread > 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-label={showBadge ? `${item.label} (${unread} belum dibaca)` : undefined}
            className={
              active
                ? "flex min-h-[44px] items-center gap-2.5 rounded-lg bg-blue-50 px-3 text-sm font-semibold text-blue-700"
                : "flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-ink"
            }
          >
            <NavIcon href={item.href} className="h-[18px] w-[18px] shrink-0" />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {showBadge ? (
              <span className="rounded-md bg-blue-700 px-1.5 py-0.5 text-xs font-semibold leading-none text-white">
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
