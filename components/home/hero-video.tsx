/* eslint-disable @next/next/no-img-element -- foto resmi VinFast lokal sebagai fallback video latar */
"use client";

import { useEffect, useRef } from "react";

const VIDEO_ID = "eIMoNFfwjO0";
/** Durasi potongan video latar (detik): hanya 0–13 detik yang diputar berulang. */
const DURASI_LOOP_DETIK = 13;

type YtPlayerEvent = {
  target: YtPlayer;
  data?: number;
};

type YtPlayer = {
  destroy: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  mute: () => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
};

type YtNamespace = {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: YtPlayerEvent) => void;
        onStateChange?: (event: YtPlayerEvent) => void;
      };
    },
  ) => YtPlayer;
};

type YtWindow = Window & {
  YT?: YtNamespace;
  onYouTubeIframeAPIReady?: () => void;
};

function ChevronDown() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-5 w-5">
      <path d="M10 3.5v12M4.5 10.5 10 16l5.5-5.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/**
 * Hero layar penuh untuk halaman pembeli dengan video latar YouTube.
 * - Video eIMoNFfwjO0 diputar tanpa suara, dipotong pada 13 detik, lalu
 *   diulang dari awal terus-menerus (loop 0–13 detik).
 * - Foto resmi VinFast menjadi fallback di belakang video.
 * - Tanpa kontrol player/pause yang terlihat; video tidak bisa diklik.
 * - Tombol "Dapatkan rekomendasi" menggulir ke section rekomendasi.
 */
export function HeroVideo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YtPlayer | null>(null);

  useEffect(() => {
    let cancelled = false;
    let monitor: number | undefined;
    const container = containerRef.current;
    if (!container) return;

    const initPlayer = () => {
      if (cancelled || !containerRef.current) return;
      const ytWindow = window as YtWindow;
      if (!ytWindow.YT?.Player) return;

      playerRef.current = new ytWindow.YT.Player(containerRef.current, {
        videoId: VIDEO_ID,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 1,
          mute: 1,
          controls: 0,
          loop: 1,
          playlist: VIDEO_ID,
          start: 0,
          end: DURASI_LOOP_DETIK,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          showinfo: 0,
          iv_load_policy: 3,
          disablekb: 1,
          fs: 0,
          autohide: 1,
          enablejsapi: 1,
        },
        events: {
          onReady: (event) => {
            const player = event.target;
            player.mute();
            player.seekTo(0, true);
            player.playVideo();
          },
          onStateChange: (event) => {
            // State 0 = ENDED: potongan 13 detik selesai → ulang dari awal.
            if (event.data === 0) {
              const player = event.target;
              player.mute();
              player.seekTo(0, true);
              player.playVideo();
            }
          },
        },
      });

      // Jaring pengaman: bila parameter `end` player tidak memotong tepat di
      // 13 detik, cek waktu berkala dan ulang dari 0 saat melewati batas.
      monitor = window.setInterval(() => {
        const player = playerRef.current;
        if (!player) return;
        try {
          if (player.getCurrentTime() >= DURASI_LOOP_DETIK) {
            player.mute();
            player.seekTo(0, true);
            player.playVideo();
          }
        } catch {
          // Player belum siap; coba lagi pada tick berikutnya.
        }
      }, 250);
    };

    const ytWindow = window as YtWindow;
    if (ytWindow.YT?.Player) {
      initPlayer();
    } else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[data-youtube-iframe-api="true"]',
      );
      if (!existing) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        script.dataset.youtubeIframeApi = "true";
        document.head.appendChild(script);
      }
      const previous = ytWindow.onYouTubeIframeAPIReady;
      ytWindow.onYouTubeIframeAPIReady = () => {
        previous?.();
        initPlayer();
      };
    }

    return () => {
      cancelled = true;
      if (monitor !== undefined) window.clearInterval(monitor);
      try {
        playerRef.current?.destroy();
      } catch {
        // Abaikan error saat cleanup player.
      }
      playerRef.current = null;
    };
  }, []);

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

      {/* Video latar YouTube — cover penuh, sedikit di-zoom untuk memangkas
          elemen UI/watermark player di tepi, dan tidak menangkap klik */}
      <div className="pointer-events-none absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
        <div className="absolute left-1/2 top-1/2 h-[56.25vw] min-h-full w-[177.78vh] min-w-full -translate-x-1/2 -translate-y-1/2 scale-[1.14] [&_iframe]:h-full [&_iframe]:w-full [&_iframe]:border-0">
          <div ref={containerRef} className="h-full w-full" />
        </div>
      </div>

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
