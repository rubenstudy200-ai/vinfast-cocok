/* eslint-disable @next/next/no-img-element -- mendukung URL resmi eksternal + fallback onError */
"use client";

import { useState } from "react";

/**
 * Gambar model resmi dengan fallback placeholder berlabel jelas.
 * Memakai <img> biasa agar URL resmi eksternal maupun file lokal dapat
 * ditampilkan tanpa konfigurasi domain Next Image tambahan.
 */
export function ModelImage({
  src,
  alt,
  className = "",
  fallbackLabel = "Foto resmi belum tersedia",
  fallbackDark = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackDark?: boolean;
}) {
  const [gagal, setGagal] = useState(false);

  if (!src || gagal) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center px-4 text-center text-[11px] font-medium uppercase tracking-[0.14em] ${
          fallbackDark
            ? "bg-zinc-800/60 text-zinc-400"
            : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
        } ${className}`}
      >
        {fallbackLabel}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setGagal(true)}
      className={className}
    />
  );
}
