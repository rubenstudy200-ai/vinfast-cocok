"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AppRole } from "@/lib/auth/roles";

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

export function NavLinks({ role }: { role: AppRole }) {
  const pathname = usePathname();
  const items = NAV_ITEMS[role];

  return (
    <nav aria-label="Navigasi utama" className="flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "shrink-0 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                : "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            }
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
