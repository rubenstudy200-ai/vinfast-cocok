/* eslint-disable @next/next/no-img-element -- panel visual memakai foto resmi VinFast lokal */
import Link from "next/link";
import type { ReactNode } from "react";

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
          src="/images/vinfast/hero-vf5.webp"
          alt="VinFast VF 5 — foto resmi VinFast Indonesia"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,13,12,0.72)_0%,rgba(10,13,12,0.42)_40%,rgba(10,13,12,0.94)_100%)]" />

        <Link href="/" className="flex items-baseline gap-2 text-white">
          <span className="font-display text-2xl font-semibold uppercase tracking-[0.1em]">
            VinFast
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-emerald-300">
            Cocok
          </span>
        </Link>

        <div className="max-w-xl">
          <p className="vf-eyebrow text-emerald-300">Electric Showroom · Indonesia</p>
          <h2 className="mt-5 font-display text-[clamp(2.4rem,4.2vw,3.9rem)] font-medium uppercase leading-[0.98] tracking-[-0.015em] text-white">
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
        <Link href="/" className="flex items-baseline gap-2 lg:hidden">
          <span className="font-display text-xl font-semibold uppercase tracking-[0.1em] text-ink dark:text-white">
            VinFast
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-700 dark:text-emerald-400">
            Cocok
          </span>
        </Link>

        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-8">
          <p className="vf-eyebrow text-emerald-700 dark:text-emerald-400">
            Akses akun
          </p>
          <h1 className="mt-3 font-display text-4xl font-medium uppercase leading-[0.98] tracking-[-0.01em] sm:text-5xl">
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
