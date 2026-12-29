import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Barlow, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VinFast Cocok — Temukan mobil listrik VinFast yang sesuai",
  description:
    "Rekomendasi model VinFast berbasis aturan, chatbot berbahasa Indonesia dengan sumber resmi, simulasi biaya, dan booking test drive.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${barlow.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-paper text-ink dark:bg-zinc-950 dark:text-zinc-100">
        {children}
      </body>
    </html>
  );
}
