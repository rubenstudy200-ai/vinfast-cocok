/* eslint-disable @next/next/no-img-element -- foto resmi VinFast lokal sebagai fallback video latar */
import Link from "next/link";

const YOUTUBE_EMBED =
  "https://www.youtube-nocookie.com/embed/nejlAUY5gEw?autoplay=1&mute=1&controls=0&loop=1&playlist=nejlAUY5gEw&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1";

/**
 * Hero layar penuh dengan video latar YouTube (autoplay, mute, loop).
 * Foto resmi VinFast dipasang di belakang iframe sebagai fallback bila video
 * tidak dapat dimuat. Dapat diakses tanpa login.
 */
export function HeroScreen({ loggedIn }: { loggedIn: boolean }) {
  return (
    <section className="relative isolate flex min-h-screen flex-col overflow-hidden bg-black text-white">
      {/* Fallback image resmi */}
      <img
        src="/images/vinfast/hero-vf5.webp"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 -z-30 h-full w-full object-cover"
      />

      {/* Video latar YouTube — cover penuh, tidak bisa diklik */}
      <div className="pointer-events-none absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
        <iframe
          src={YOUTUBE_EMBED}
          title="Video latar VinFast"
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          tabIndex={-1}
          className="pointer-events-none absolute left-1/2 top-1/2 h-[56.25vw] min-h-full w-[177.78vh] min-w-full -translate-x-1/2 -translate-y-1/2 border-0"
        />
      </div>

      {/* Overlay gelap solid agar teks terbaca (tanpa gradien) */}
      <div className="absolute inset-0 -z-10 bg-black/45" aria-hidden="true" />

      <header className="relative z-10 flex h-16 items-center justify-between px-5 sm:h-20 sm:px-10 lg:px-16">
        <Link href="/" className="text-base font-bold tracking-tight text-white sm:text-lg">
          VinFast Cocok
        </Link>
        {!loggedIn ? (
          <Link
            href="/masuk"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-white/40 bg-black/30 px-4 text-sm font-medium text-white transition-colors hover:bg-black/55"
          >
            Masuk
          </Link>
        ) : null}
      </header>

      <div className="relative z-10 flex flex-1 flex-col justify-end px-5 pb-16 sm:px-10 sm:pb-24 lg:px-16">
        <h1 className="max-w-4xl text-[clamp(2.25rem,6vw,5.25rem)] font-bold leading-[1.05] tracking-tight text-white">
          Temukan mobil VinFast yang cocok untuk mu
        </h1>
        <div className="mt-8">
          {loggedIn ? (
            <a href="#rekomendasi" className="vf-btn vf-btn-primary">
              Cari mobil yang cocok
            </a>
          ) : (
            <Link href="/masuk?next=%2F" className="vf-btn vf-btn-primary">
              Cari mobil yang cocok
            </Link>
          )}
        </div>
      </div>

      <p className="relative z-10 px-5 pb-5 text-[11px] leading-4 text-white/65 sm:px-10 lg:px-16">
        VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi resmi VinFast.
        Video latar: YouTube · foto fallback: VinFast Indonesia.
      </p>
    </section>
  );
}
