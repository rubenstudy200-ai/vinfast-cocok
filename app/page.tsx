import type { Metadata } from "next";
import { Suspense } from "react";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { AppShell } from "@/components/app-shell";
import { FloatingChatLoader } from "@/components/chat/floating-chat-loader";
import { HeroVideo } from "@/components/home/hero-video";
import { FloatingInboxLoader } from "@/components/inbox/floating-inbox-loader";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Beranda — VinFast Cocok" };

/**
 * Halaman beranda pembeli: hero video layar penuh + CTA ke halaman Rekomendasi.
 * Fitur utama ada di halaman terpisah: /rekomendasi, /booking, /simulasi-biaya.
 */
export default async function PembeliHomePage({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string; inbox?: string }>;
}) {
  const current = await requireRole(["pembeli"]);
  const { chat, inbox } = await searchParams;

  return (
    <>
      <VisitTracker />
      <AppShell role="pembeli" profile={current.profile} overlayHeader>
        <HeroVideo />
      </AppShell>
      <Suspense fallback={null}>
        <FloatingChatLoader initialOpen={chat === "1"} />
        <FloatingInboxLoader initialOpen={inbox === "1"} />
      </Suspense>
    </>
  );
}
