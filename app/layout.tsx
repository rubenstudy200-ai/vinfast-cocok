import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Titillium_Web } from "next/font/google";
import { Preloader } from "@/components/ui/preloader";
import "./globals.css";

/**
 * Titillium Web — sans-serif geometris-humanis yang paling dekat dengan
 * karakter huruf Porsche Next di situs resmi Porsche (font proprietary tidak
 * boleh/disalin langsung), sehingga dipakai sebagai typeface utama aplikasi.
 */
const titillium = Titillium_Web({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-titillium",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VinFast Cocok — Temukan mobil listrik VinFast yang sesuai",
  description:
    "Rekomendasi model VinFast berbasis aturan, chatbot berbahasa Indonesia dengan sumber resmi, simulasi biaya, dan booking test drive.",
  icons: {
    icon: "/images/vinfast/vinfast-logo.png",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={`${titillium.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper text-ink">
        <Preloader />
        {children}
      </body>
    </html>
  );
}
