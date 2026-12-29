"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Tombol sales menandai permintaan "Minta dihubungi sales" menjadi ditindaklanjuti. */
export function SalesRequestFollowUpButton({
  requestId,
  alreadyFollowedUp,
}: {
  requestId: string;
  alreadyFollowedUp: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (alreadyFollowedUp) return null;

  async function handleClick() {
    if (!window.confirm("Tandai permintaan ini sudah ditindaklanjuti?")) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/sales-requests/${requestId}/follow-up`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menindaklanjuti permintaan.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menindaklanjuti permintaan.");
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
        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Memproses…" : "Tandai ditindaklanjuti"}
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
