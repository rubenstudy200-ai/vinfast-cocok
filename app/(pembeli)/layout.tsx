import type { ReactNode } from "react";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { AppShell } from "@/components/app-shell";
import { FloatingChatLoader } from "@/components/chat/floating-chat-loader";
import { GuestChatPrompt } from "@/components/chat/guest-chat-prompt";
import { FloatingInboxLoader } from "@/components/inbox/floating-inbox-loader";
import { homeForRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/server";

// Halaman pembeli dirender per request (status login & role dari cookie).
export const dynamic = "force-dynamic";

/**
 * Layout halaman pembeli: tamu (belum login) tetap bisa membuka halaman publik
 * seperti /rekomendasi dan /simulasi-biaya. Halaman yang butuh akun
 * (/booking, /chat, /profil) memanggil requireRole sendiri.
 */
export default async function PembeliLayout({ children }: { children: ReactNode }) {
  const current = await getCurrentUser();
  if (current && current.profile.role !== "pembeli") {
    redirect(homeForRole(current.profile.role));
  }
  const pembeli = current?.profile.role === "pembeli" ? current : null;

  return (
    <>
      <VisitTracker />
      <AppShell role={pembeli ? "pembeli" : null} profile={pembeli?.profile ?? null}>
        {children}
      </AppShell>
      {pembeli ? (
        <Suspense fallback={null}>
          <FloatingChatLoader />
          <FloatingInboxLoader />
        </Suspense>
      ) : (
        <GuestChatPrompt />
      )}
    </>
  );
}
