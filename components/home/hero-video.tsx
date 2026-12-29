/* eslint-disable @next/next/no-img-element -- foto resmi VinFast lokal sebagai fallback video latar */
"use client";

import Link from "next/link";
import { useRef, useState } from "react";

const VIDEO_ID = "nejlAUY5gEw";
const EMBED_URL = `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?autoplay=1&mute=1&controls=0&loop=1&playlist=${VIDEO_ID}&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1`;

function PauseIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-4 w-4">
      <rect x="5" y="4" width="3.5" height="12" rx="1" />
      <rect x="11.5" y="4" width="3.5" height="12" rx="1" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-4 w-4">
      <path d="M6.5 4.2v11.6a.8.8 0 0 0 1.2.7l9-5.8a.8.8 0 0 0 0-1.4l-9-5.8a.8.8 0 0 0-1.2.7Z" />
    </svg>
  );
}

function ChevronDown() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
      <path d="M10 3.5v12M4.5 10.5 10 16l5.5-5.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Hero layar penuh untuk halaman pembeli dengan video latar YouTube.
 * - Foto resmi VinFast menjadi fallback di belakang video.
 * - Tombol "Dapatkan rekomendasi" menggulir ke section rekomendasi.
 * - Tombol jeda/putar tersedia (44px) dan video dijeda otomatis bila
 *   pengguna memilih prefers-reduced-motion.
 */
export function HeroVideo() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [playing, setPlaying] = useState(true);

  function kirimPerintah(func: "pauseVideo" | "playVideo") {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args: [] }),
      "*",
    );
  }

  function toggleVideo() {
    const berikutnya = !playing;
    kirimPerintah(berikutnya ? "playVideo" : "pauseVideo");
    setPlaying(berikutnya);
  }

  function handleIframeLoad() {
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      kirimPerintah("pauseVideo");
      setPlaying(false);
    }
  }

  return (
    <section
      aria-label="Hero VinFast Cocok"
      className="relative isolate flex min-h-screen flex-col overflow-hidden bg-black text-white"
    >
      {/* Fallback foto resmi */}
      <img
        src="/images/vinfast/hero-vf5.webp"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 -z-30 h-full w-full object-cover"
      />

      {/* Video latar YouTube — cover penuh, tidak menangkap klik */}
      <div className="pointer-events-none absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
        <iframe
          ref={iframeRef}
          src={EMBED_URL}
          title="Video latar VinFast"
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          tabIndex={-1}
          onLoad={handleIframeLoad}
          className="pointer-events-none absolute left-1/2 top-1/2 h-[56.25vw] min-h-full w-[177.78vh] min-w-full -translate-x-1/2 -translate-y-1/2 border-0"
        />
      </div>

      {/* Overlay gelap solid agar teks terbaca (tanpa gradien) */}
      <div className="absolute inset-0 -z-10 bg-black/40" aria-hidden="true" />

      <header className="relative z-10 flex h-16 items-center justify-center px-5 sm:h-20 sm:px-10">
        <Link
          href="/"
          className="text-lg font-bold tracking-tight text-white sm:text-xl"
        >
          VinFast Cocok
        </Link>
      </header>

      <div className="relative z-10 flex flex-1 flex-col justify-end px-5 pb-14 sm:px-10 sm:pb-20 lg:px-16 lg:pb-24">
        <h1 className="max-w-4xl text-[clamp(2.25rem,6vw,5rem)] font-bold leading-[1.05] tracking-[-0.02em] text-white">
          Temukan mobil VinFast yang cocok untuk mu
        </h1>
        <div className="mt-8">
          <a href="#rekomendasi" className="vf-btn vf-btn-primary">
            Dapatkan rekomendasi
          </a>
        </div>
      </div>

      {/* Kontrol jeda/putar video (material translusen) */}
      <button
        type="button"
        onClick={toggleVideo}
        aria-label={playing ? "Jeda video latar" : "Putar video latar"}
        className="vf-material-dark absolute bottom-6 right-5 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-black/60 sm:bottom-8 sm:right-8"
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>

      {/* Petunjuk gulir ke bawah */}
      <a
        href="#rekomendasi"
        aria-label="Gulir ke rekomendasi"
        className="absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 text-white/65 transition-colors hover:text-white sm:inline-flex"
      >
        <ChevronDown />
      </a>

      <p className="relative z-10 max-w-[80%] px-5 pb-5 pr-16 text-[11px] leading-4 text-white/60 sm:px-10 sm:pb-6 sm:text-white/55 lg:px-16">
        VinFast Cocok adalah proyek kuliah UAS AI dalam Bisnis, bukan aplikasi resmi VinFast.
        Video latar: YouTube · foto fallback: VinFast Indonesia.
      </p>
    </section>
  );
}
