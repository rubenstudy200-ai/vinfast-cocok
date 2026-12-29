"use client";

import { useEffect, useRef } from "react";

/**
 * Hero layar penuh untuk halaman pembeli.
 * Memakai video latar lokal (potongan dari YouTube eIMoNFfwjO0) dengan elemen
 * <video> native — tanpa iframe/player YouTube sehingga tidak ada kontrol atau
 * overlay player yang terlihat. Video tanpa suara, dipotong pada 13 detik, lalu
 * diulang dari awal terus-menerus.
 */
const DURASI_LOOP_DETIK = 13;

function ChevronDown() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
      <path d="M10 3.5v12M4.5 10.5 10 16l5.5-5.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function HeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    const kurangiGerak = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (kurangiGerak) {
      video.pause();
      return;
    }

    const ulangDariAwal = () => {
      try {
        video.currentTime = 0;
      } catch {
        // Video belum siap; coba lagi di frame berikutnya.
      }
      void video.play().catch(() => {
        // Autoplay dapat ditolak browser; poster tetap tampil.
      });
    };
    const saatSelesai = () => ulangDariAwal();
    video.addEventListener("ended", saatSelesai);

    let raf = 0;
    const pantauWaktu = () => {
      if (video.currentTime >= DURASI_LOOP_DETIK) {
        ulangDariAwal();
      }
      raf = window.requestAnimationFrame(pantauWaktu);
    };
    raf = window.requestAnimationFrame(pantauWaktu);

    void video.play().catch(() => {
      // Autoplay dapat ditolak browser; poster tetap tampil.
    });

    return () => {
      window.cancelAnimationFrame(raf);
      video.removeEventListener("ended", saatSelesai);
    };
  }, []);

  return (
    <section
      aria-label="Hero VinFast Cocok"
      className="relative isolate flex min-h-screen flex-col overflow-hidden bg-black text-white"
    >
      {/* Video latar native: tanpa kontrol, tanpa suara, tanpa UI player */}
      <video
        ref={videoRef}
        src="/videos/hero-vinfast-720.mp4"
        poster="/images/vinfast/hero-vf5-1920.webp"
        autoPlay
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        controls={false}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-20 h-[112%] w-full object-cover object-top"
      />

      {/* Overlay gelap solid agar teks terbaca (tanpa gradien) */}
      <div className="absolute inset-0 -z-10 bg-black/40" aria-hidden="true" />

      <div className="relative z-10 flex flex-1 flex-col justify-end px-5 pb-9 pt-24 sm:px-10 sm:pb-12 sm:pt-28 lg:px-16 lg:pb-14">
        <h1 className="max-w-4xl text-[clamp(1.75rem,4vw,3.25rem)] font-normal uppercase leading-[1.12] tracking-[0.01em] text-white">
          Temukan mobil VinFast
          <br />
          yang cocok untuk mu
        </h1>
        <div className="mt-7">
          <a href="#rekomendasi" className="vf-btn vf-btn-primary !min-h-[44px] !px-5 !text-sm">
            Dapatkan rekomendasi
          </a>
        </div>
      </div>

      {/* Petunjuk gulir ke bawah */}
      <a
        href="#rekomendasi"
        aria-label="Gulir ke rekomendasi"
        className="absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 text-white/65 transition-colors hover:text-white sm:inline-flex"
      >
        <ChevronDown />
      </a>
    </section>
  );
}
