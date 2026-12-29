"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Tombol klasifikasi ulang manual prospek oleh sales (mis. setelah fallback gagal). */
export function ProspectReclassifyButton({ prospectId }: { prospectId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/sales/prospek/${prospectId}/reclassify`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Klasifikasi gagal dijalankan.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Klasifikasi gagal dijalankan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className="rounded-lg border border-emerald-600 px-3 py-1.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
      >
        {loading ? "Menjalankan klasifikasi…" : "Jalankan klasifikasi ulang"}
      </button>
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
