"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const ANON_KEY = "vinfast_cocok_anon_id";

function getOrCreateAnonId(): string | null {
  try {
    const existing = window.localStorage.getItem(ANON_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `anon-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(ANON_KEY, generated);
    return generated;
  } catch {
    return null;
  }
}

/**
 * Mencatat event `page_view` untuk funnel KPI (PRD 10) dengan anon_id stabil
 * di localStorage. Best-effort; kegagalan tidak memengaruhi UI.
 */
export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const anonId = getOrCreateAnonId();
    if (!anonId) return;
    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "page_view", anonId, path: pathname || "/" }),
      keepalive: true,
    }).catch(() => {
      // Pencatatan event bersifat best-effort.
    });
  }, [pathname]);

  return null;
}
