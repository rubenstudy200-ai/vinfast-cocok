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

const STORAGE_PREFIX = "vf-count:";

/**
 * Angka berjalan (count up) saat pertama terlihat di viewport.
 * - Nilai awal: melanjutkan dari angka terakhir yang pernah ditampilkan
 *   (disimpan per `id` di sessionStorage / nilai tampilan sebelumnya), bukan
 *   selalu mulai dari 0.
 * - Saat `value` berubah (mis. ganti filter periode/input), animasi berlanjut
 *   dari angka yang sedang tampil menuju nilai baru.
 * Menghormati prefers-reduced-motion (langsung nilai akhir).
 */
export function CountUp({
  value,
  format = "integer",
  durationMs = 900,
  className = "",
  id,
}: {
  value: number;
  format?: CountUpFormat;
  durationMs?: number;
  className?: string;
  /** Kunci stabil untuk mengingat angka terakhir antar-remount/navigasi. */
  id?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(value);
  const displayRef = useRef(value);
  const startedRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !Number.isFinite(value)) return;
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      displayRef.current = value;
      return;
    }

    const storageKey = id ? `${STORAGE_PREFIX}${id}` : null;
    const bacaTersimpan = (): number | null => {
      if (!storageKey) return null;
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        if (raw === null) return null;
        const n = Number(raw);
        return Number.isFinite(n) ? n : null;
      } catch {
        return null;
      }
    };
    const simpan = (n: number) => {
      if (!storageKey) return;
      try {
        window.sessionStorage.setItem(storageKey, String(n));
      } catch {
        // sessionStorage tidak tersedia — abaikan.
      }
    };

    let raf = 0;
    let started = false;
    const animate = () => {
      // Remount/navigasi: lanjutkan dari angka terakhir; dalam komponen yang
      // sama: mulai dari angka yang sedang tampil.
      const tersimpan = startedRef.current ? null : bacaTersimpan();
      const from = tersimpan !== null ? tersimpan : startedRef.current ? displayRef.current : 0;
      const to = value;
      const start = performance.now();
      setDisplay(from);
      displayRef.current = from;

      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = from + (to - from) * eased;
        setDisplay(current);
        displayRef.current = current;
        if (progress < 1) {
          raf = requestAnimationFrame(tick);
        } else {
          setDisplay(to);
          displayRef.current = to;
          simpan(to);
        }
      };
      raf = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !started) {
            started = true;
            startedRef.current = true;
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
      // Simpan angka terakhir yang sempat tampil agar kunjungan berikutnya melanjutkan.
      if (started) simpan(displayRef.current);
    };
  }, [value, durationMs, id]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatValue(display, format)}
    </span>
  );
}
