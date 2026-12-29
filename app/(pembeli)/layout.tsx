import type { ReactNode } from "react";
import { Suspense } from "react";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { AppShell } from "@/components/app-shell";
import { FloatingChatLoader } from "@/components/chat/floating-chat-loader";
import { FloatingInboxLoader } from "@/components/inbox/floating-inbox-loader";
import { requireRole } from "@/lib/auth/server";

// Halaman terproteksi wajib dirender per request (status login & role dari cookie).
export const dynamic = "force-dynamic";

/** Guard server: hanya role `pembeli` yang boleh mengakses halaman di grup ini. */
export default async function PembeliLayout({ children }: { children: ReactNode }) {
  const current = await requireRole(["pembeli"]);
  return (
    <>
      <VisitTracker />
      <AppShell role="pembeli" profile={current.profile}>
        {children}
      </AppShell>
      <Suspense fallback={null}>
        <FloatingChatLoader />
        <FloatingInboxLoader />
      </Suspense>
    </>
  );
}
