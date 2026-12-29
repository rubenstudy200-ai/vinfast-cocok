import Link from "next/link";
import type { ReactNode } from "react";

/** Kerangka bersama halaman masuk/daftar: identitas, kartu form, disclaimer merek. */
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
    <main className="flex flex-1 flex-col items-center justify-center bg-zinc-50 px-4 py-10 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <Link
            href="/"
            className="text-xl font-semibold tracking-tight text-emerald-800 dark:text-emerald-400"
          >
            VinFast Cocok
          </Link>
          <p className="mt-1 text-xs text-zinc-500">
            Sistem rekomendasi mobil listrik VinFast untuk pasar Indonesia
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {title}
          </h1>
          <p className="mt-1 mb-5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            {subtitle}
          </p>
          {children}
        </div>

        <footer className="mt-6 space-y-1 text-center text-xs leading-5 text-zinc-500">
          <p>
            VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi
            resmi VinFast. VinFast adalah merek milik VinFast Auto.
          </p>
          <p>Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian.</p>
        </footer>
      </div>
    </main>
  );
}
