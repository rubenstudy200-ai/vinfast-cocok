import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "VinFast Cocok — Temukan mobil listrik VinFast yang sesuai",
  description:
    "Rekomendasi model VinFast berbasis aturan, chatbot berbahasa Indonesia dengan sumber resmi, dan booking test drive.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
