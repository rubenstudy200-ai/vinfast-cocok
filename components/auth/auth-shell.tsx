/* eslint-disable @next/next/no-img-element -- panel visual memakai foto resmi VinFast lokal */
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

function LogoVinFast({
  terang = false,
  className = "h-6 w-auto sm:h-7",
}: {
  terang?: boolean;
  className?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src="/images/vinfast/vinfast-logo.png"
        alt=""
        width={124}
        height={28}
        priority
        className={`${className} ${terang ? "brightness-0 invert" : ""}`}
      />
      <span
        aria-hidden="true"
        className={`text-sm font-semibold tracking-tight ${
          terang ? "text-white" : "text-ink"
        }`}
      >
        Cocok
      </span>
    </span>
  );
}

const POIN = [
  "Skor rekomendasi 4 faktor berbobot, dihitung aturan yang bisa diperiksa.",
  "Chatbot RAG leksikal dengan sitasi dokumen resmi [S1]–[S5].",
  "Booking test drive, notifikasi, dan prospek sales yang tercatat rapi.",
];

/** Kerangka bersama halaman masuk/daftar: panel editorial gelap + panel form terang. */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-screen bg-paper text-ink lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] dark:bg-zinc-950 dark:text-zinc-100">
      {/* Panel visual resmi VinFast (desktop) */}
      <aside className="relative isolate hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex xl:p-14">
        <img
          src="/images/vinfast/hero-vf5-1920.webp"
          alt="VinFast VF 5 — foto resmi VinFast Indonesia"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-zinc-950/65" />

        <Link href="/" aria-label="VinFast Cocok" className="relative z-10 inline-flex">
          <LogoVinFast terang className="h-7 w-auto sm:h-8" />
        </Link>

        <div className="max-w-xl">
          <h2 className="text-[clamp(2.4rem,4.2vw,3.9rem)] font-bold leading-[1.02] tracking-[-0.02em] text-white">
            Masa depan mobilitas listrik dimulai dari pertimbangan yang jernih.
          </h2>
          <ul className="mt-7 space-y-2.5 border-t border-white/20 pt-6 text-sm leading-6 text-zinc-200">
            {POIN.map((p) => (
              <li key={p} className="flex gap-3">
                <span aria-hidden="true" className="mt-2.5 h-px w-4 shrink-0 bg-emerald-300" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[10px] uppercase tracking-[0.16em] text-white/50">
          Foto: VinFast Indonesia — halaman About Us · Bukan situs resmi VinFast
        </p>
      </aside>

      {/* Panel form */}
      <section className="flex min-h-screen flex-col px-5 py-8 sm:px-10 sm:py-10 lg:px-12 xl:px-16">
        <Link href="/" aria-label="VinFast Cocok" className="inline-flex lg:hidden">
          <LogoVinFast className="h-6 w-auto sm:h-7" />
        </Link>

        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-8">
          <h1 className="text-4xl font-bold leading-[1.02] tracking-[-0.02em] sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 mb-6 max-w-lg text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            {subtitle}
          </p>
          {children}
        </div>

        <footer className="mx-auto mt-6 w-full max-w-xl space-y-1 border-t border-zinc-200 pt-4 text-[11px] leading-5 text-zinc-500 dark:border-zinc-800">
          <p>
            VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi resmi
            VinFast. VinFast adalah merek milik VinFast Auto.
          </p>
          <p>Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian.</p>
        </footer>
      </section>
    </main>
  );
}
