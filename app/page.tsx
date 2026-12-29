import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { VisitTracker } from "@/components/analytics/visit-tracker";
import { AppShell } from "@/components/app-shell";
import { FloatingChatLoader } from "@/components/chat/floating-chat-loader";
import { GuestChatPrompt } from "@/components/chat/guest-chat-prompt";
import { HeroVideo } from "@/components/home/hero-video";
import { FloatingInboxLoader } from "@/components/inbox/floating-inbox-loader";
import { homeForRole } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Beranda — VinFast Cocok" };

/**
 * Beranda publik: hero video layar penuh + CTA ke halaman Rekomendasi.
 * Tamu (belum login) boleh melihat beranda, rekomendasi, dan simulasi biaya;
 * tombol "Masuk" ada di header. Fitur yang butuh akun (chat, booking) diarahkan ke /masuk.
 */
export default async function PembeliHomePage({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string; inbox?: string; login?: string; next?: string }>;
}) {
  const current = await getCurrentUser();
  if (current && current.profile.role !== "pembeli") {
    redirect(homeForRole(current.profile.role));
  }
  const pembeli = current?.profile.role === "pembeli" ? current : null;
  const { chat, inbox, login, next } = await searchParams;

  return (
    <>
      <VisitTracker />
      <AppShell
        role={pembeli ? "pembeli" : null}
        profile={pembeli?.profile ?? null}
        overlayHeader
        loginOpen={login === "1"}
        loginNext={next}
      >
        <HeroVideo />
      </AppShell>
      {pembeli ? (
        <Suspense fallback={null}>
          <FloatingChatLoader initialOpen={chat === "1"} />
          <FloatingInboxLoader initialOpen={inbox === "1"} />
        </Suspense>
      ) : (
        <GuestChatPrompt />
      )}
    </>
  );
}
