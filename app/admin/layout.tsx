import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/server";

// Halaman terproteksi wajib dirender per request (status login & role dari cookie).
export const dynamic = "force-dynamic";

/** Guard server: hanya role `admin` yang boleh mengakses halaman di grup ini. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const current = await requireRole(["admin"]);
  return (
    <AppShell role="admin" profile={current.profile}>
      {children}
    </AppShell>
  );
}
