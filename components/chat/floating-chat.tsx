"use client";

import { useEffect, useState } from "react";
import { CHAT_OPEN_EVENT } from "@/lib/chat-event";
import {
  ChatClient,
  type ChatMessageItem,
  type ChatSessionSummary,
  type DealerOption,
} from "./chat-client";

function ChatIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-6 w-6">
        <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-6 w-6">
      <path
        d="M4.5 6.5A2.5 2.5 0 0 1 7 4h10a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 16H9l-4.5 3.5V6.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M8 8.5h8M8 11.5h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Chatbot sebagai ikon mengambang di kanan bawah halaman pembeli.
 * Panel chat dibuka/tutup tanpa mengubah logika API chat yang sudah ada.
 */
export function FloatingChat({
  initialSessions,
  initialSessionId,
  initialMessages,
  dealers,
  hasDocuments,
  initialOpen = false,
}: {
  initialSessions: ChatSessionSummary[];
  initialSessionId: string | null;
  initialMessages: ChatMessageItem[];
  dealers: DealerOption[];
  hasDocuments: boolean;
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);

  useEffect(() => {
    const buka = () => setOpen(true);
    const cekHash = () => {
      if (window.location.hash === "#chat") setOpen(true);
    };
    window.addEventListener(CHAT_OPEN_EVENT, buka);
    window.addEventListener("hashchange", cekHash);
    return () => {
      window.removeEventListener(CHAT_OPEN_EVENT, buka);
      window.removeEventListener("hashchange", cekHash);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      {open ? (
        <div
          id="floating-chat-panel"
          role="dialog"
          aria-label="Chatbot VinFast"
          className="fixed bottom-20 left-3 right-3 z-[70] flex h-[min(660px,calc(100dvh-6.5rem))] flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl sm:left-auto sm:right-4 sm:w-[420px]"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-white px-4 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Tanya chatbot</p>
              <p className="text-xs text-zinc-500">Jawaban dari dokumen resmi dengan sitasi.</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup chatbot"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-50"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {!hasDocuments ? (
            <p
              role="status"
              className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs leading-5 text-amber-800"
            >
              Dokumen resmi belum tersedia. Chatbot akan menjawab belum menemukan informasi sampai
              dokumen ditambahkan dan diindeks.
            </p>
          ) : null}

          <div className="min-h-0 flex-1 overflow-hidden p-2.5 sm:p-3">
            <ChatClient
              initialSessions={initialSessions}
              initialSessionId={initialSessionId}
              initialMessages={initialMessages}
              dealers={dealers}
            />
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Tutup chatbot" : "Buka chatbot"}
        aria-expanded={open}
        aria-controls="floating-chat-panel"
        className="fixed bottom-4 right-4 z-[70] inline-flex h-14 w-14 items-center justify-center rounded-full bg-blue-700 text-white shadow-lg transition-colors hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        <ChatIcon open={open} />
      </button>
    </>
  );
}
