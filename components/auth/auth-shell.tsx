import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

function LogoVinFast({ className = "h-6 w-auto sm:h-7" }: { className?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src="/images/vinfast/vinfast-logo.png"
        alt=""
        width={124}
        height={28}
        priority
        className={className}
      />
      <span aria-hidden="true" className="text-sm font-semibold tracking-tight text-ink">
        Cocok
      </span>
    </span>
  );
}

/**
 * Kerangka halaman masuk/daftar: kotak pop-up (modal) di tengah layar dengan
 * latar belakang foto hero yang diburamkan (blur) dan digelapkan.
 */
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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-zinc-950 p-4 text-ink sm:p-6">
      {/* Latar belakang: foto hero resmi VinFast, diburamkan + digelapkan */}
      <div className="absolute inset-0" aria-hidden="true">
        <Image
          src="/images/vinfast/hero-vf5-1920.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="scale-105 object-cover blur-[6px]"
        />
        <div className="absolute inset-0 bg-zinc-950/55 backdrop-blur-[2px]" />
      </div>

      {/* Kotak pop-up login */}
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/40 bg-white p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.65)] sm:p-8"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link href="/" aria-label="VinFast Cocok" className="inline-flex">
            <LogoVinFast className="h-6 w-auto sm:h-7" />
          </Link>
          <Link
            href="/"
            aria-label="Tutup dan kembali ke beranda"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-ink"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
              <path
                d="M6 6l12 12M18 6 6 18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </Link>
        </div>

        <h1
          id="auth-modal-title"
          className="text-3xl font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-4xl"
        >
          {title}
        </h1>
        <p className="mb-6 mt-2 max-w-lg text-sm leading-6 text-zinc-600">{subtitle}</p>
        {children}
      </section>
    </main>
  );
}
