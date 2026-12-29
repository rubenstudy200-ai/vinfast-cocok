import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth/server";

// Halaman terproteksi wajib dirender per request (status login & role dari cookie).
export const dynamic = "force-dynamic";

/** Guard server: notifikasi boleh diakses `pembeli` dan `sales`; admin diarahkan ke beranda role. */
export default async function NotifikasiLayout({ children }: { children: ReactNode }) {
  const current = await requireRole(["pembeli", "sales"]);
  return (
    <AppShell role={current.profile.role} profile={current.profile}>
      {children}
    </AppShell>
  );
}
