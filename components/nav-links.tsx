"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { AppRole } from "@/lib/auth/roles";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/lib/notifications-event";

export type NavItem = {
  href: string;
  label: string;
};

export const NAV_ITEMS: Record<AppRole, readonly NavItem[]> = {
  pembeli: [
    { href: "/rekomendasi", label: "Rekomendasi" },
    { href: "/chat", label: "Chatbot" },
    { href: "/simulasi-biaya", label: "Simulasi Biaya" },
    { href: "/booking", label: "Booking" },
    { href: "/notifikasi", label: "Notifikasi" },
    { href: "/profil", label: "Profil" },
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
  if (pathname === href) return true;
  // /admin tidak boleh aktif untuk /admin/models (hanya prefix untuk item non-root)
  return href !== "/admin" && pathname.startsWith(`${href}/`);
}

export function NavLinks({
  role,
  initialUnread = 0,
}: {
  role: AppRole;
  initialUnread?: number;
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

  // Polling ringan badge belum dibaca tiap 30 detik (PRD 4.2).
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

  return (
    <nav aria-label="Navigasi utama" className="flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const showBadge = item.href === "/notifikasi" && unread > 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-label={
              showBadge ? `${item.label} (${unread} belum dibaca)` : undefined
            }
            className={
              active
                ? "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                : "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            }
          >
            {item.label}
            {showBadge ? (
              <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
