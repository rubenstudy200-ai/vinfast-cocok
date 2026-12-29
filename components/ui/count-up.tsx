"use client";

import { useEffect, useRef, useState } from "react";

export type CountUpFormat = "integer" | "decimal1" | "decimal2" | "percent1" | "rupiah";

function formatValue(value: number, format: CountUpFormat): string {
  switch (format) {
    case "decimal1":
      return value.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    case "decimal2":
      return value.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case "percent1":
      return `${value.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
    case "rupiah":
      return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
    default:
      return Math.round(value).toLocaleString("id-ID");
  }
}

/**
 * Angka berjalan naik (count up) saat pertama kali terlihat di viewport.
 * Menghormati prefers-reduced-motion (langsung nilai akhir).
 */
export function CountUp({
  value,
  format = "integer",
  durationMs = 900,
  className = "",
}: {
  value: number;
  format?: CountUpFormat;
  durationMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || !Number.isFinite(value)) return;
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      // Nilai awal sudah nilai akhir; tidak perlu animasi.
      return;
    }

    let raf = 0;
    let started = false;
    const animate = () => {
      const start = performance.now();
      const from = 0;
      const to = value;
      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(from + (to - from) * eased);
        if (progress < 1) raf = requestAnimationFrame(tick);
        else setDisplay(to);
      };
      setDisplay(0);
      raf = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !started) {
            started = true;
            observer.disconnect();
            animate();
            break;
          }
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatValue(display, format)}
    </span>
  );
}
