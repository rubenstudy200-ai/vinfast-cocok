"use client";

import { useEffect } from "react";
import { LOGIN_OPEN_EVENT } from "@/lib/login-event";

/**
 * Tamu yang membuka halaman terproteksi (mis. /booking) langsung melihat
 * pop-up login di atas halaman tersebut. Pop-up dirender oleh AppShell.
 */
export function GuestLoginGate() {
  useEffect(() => {
    const ev = new CustomEvent(LOGIN_OPEN_EVENT, { cancelable: true });
    window.dispatchEvent(ev);
  }, []);

  return null;
}
