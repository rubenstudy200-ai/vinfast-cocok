import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Detail Prospek — Sales VinFast Cocok" };

export default async function ProspekDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["sales"]);
  const { id } = await params;

  return (
    <PlaceholderPage
      step="Halaman sales dealer"
      title="Detail prospek"
      description={`Profil, kebutuhan, ringkasan chat ber-consent, hasil klasifikasi, rekomendasi, dan booking prospek ${id} akan tampil di sini.`}
    />
  );
}
