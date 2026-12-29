import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/placeholder-page";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Chatbot — VinFast Cocok" };

export default async function ChatPage() {
  await requireRole(["pembeli"]);
  return (
    <PlaceholderPage
      step="Halaman calon pembeli"
      title="Chatbot VinFast"
      description="Tanyakan harga, jarak tempuh, charging, atau garansi. Jawaban disertai sitasi dari dokumen resmi yang tersedia."
    />
  );
}
