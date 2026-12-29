"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type Phase = "show" | "exit" | "done";

/**
 * Preloader landing: sekali saat pertama membuka situs (per sesi tab),
 * overlay gelap dengan logo VinFast, cincin cahaya biru, dan progress bar.
 * Lalu tirai terangkat ke atas memperlihatkan hero. Menghormati reduced-motion.
 */
export function Preloader() {
  const [phase, setPhase] = useState<Phase>("show");

  useEffect(() => {
    const sudah = (() => {
      try {
        return window.sessionStorage.getItem("vf_preloaded") === "1";
      } catch {
        return false;
      }
    })();
    const kurangiGerak = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (sudah || kurangiGerak) {
      const raf = requestAnimationFrame(() => setPhase("done"));
      return () => cancelAnimationFrame(raf);
    }

    try {
      window.sessionStorage.setItem("vf_preloaded", "1");
    } catch {
      // sessionStorage tidak tersedia (mode privat ketat) — tetap tampil sekali.
    }

    const timers: number[] = [];
    timers.push(window.setTimeout(() => setPhase("exit"), 1400));
    timers.push(window.setTimeout(() => setPhase("done"), 2060));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  if (phase === "done") return null;

  return (
    <div
      aria-hidden="true"
      className={`vf-preloader fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden bg-[#070b14] text-white ${
        phase === "exit" ? "vf-preloader-out pointer-events-none" : ""
      }`}
    >
      {/* Cincin cahaya biru di belakang logo */}
      <div className="relative flex h-36 w-36 items-center justify-center">
        <span className="vf-preloader-ring absolute inset-0 rounded-full border border-blue-400/50" />
        <span
          className="vf-preloader-ring absolute inset-3 rounded-full border border-blue-400/30"
          style={{ animationDelay: "260ms" }}
        />
        <span className="absolute inset-6 rounded-full bg-blue-500/15 blur-xl" />
        <div className="vf-preloader-logo relative flex flex-col items-center">
          <Image
            src="/images/vinfast/vinfast-logo.png"
            alt=""
            width={170}
            height={38}
            priority
            className="h-8 w-auto brightness-0 invert sm:h-10"
          />
          <span className="vf-preloader-text mt-4 text-[11px] font-semibold uppercase text-white/80">
            Cocok
          </span>
        </div>
      </div>

      <p className="mt-6 max-w-xs text-center text-xs leading-5 text-white/60">
        Temukan mobil listrik VinFast yang cocok untukmu.
      </p>

      <div className="vf-preloader-bar mt-7 h-[3px] w-44 overflow-hidden rounded-full bg-white/10">
        <span className="block h-full w-full rounded-full bg-blue-500" />
      </div>
    </div>
  );
}
