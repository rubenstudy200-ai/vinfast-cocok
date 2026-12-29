"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { ChatSource } from "@/lib/rag/answer";

export type ChatSessionSummary = {
  id: string;
  judul: string | null;
  consent_followup: boolean;
  created_at: string;
  updated_at: string;
};

export type ChatMessageItem = {
  id: string;
  role: "user" | "assistant";
  isi: string;
  sumber: ChatSource[];
  kategori_jawaban: string | null;
  latency_ms: number | null;
  created_at: string;
};

export type DealerOption = {
  id: string;
  nama: string;
  kota: string;
};

type ChatResponse = {
  sessionId: string;
  consent: boolean;
  userMessage: ChatMessageItem;
  assistantMessage: ChatMessageItem;
  error?: string;
};

type MessageResponse = {
  session: ChatSessionSummary;
  messages: ChatMessageItem[];
  error?: string;
};

const AI_DISCLAIMER =
  "Jawaban AI dapat salah; konfirmasi ke sales sebelum keputusan pembelian.";

const SARAN_PERTANYAAN = [
  "Berapa jarak tempuh VF 5?",
  "Berapa harga OTR VF 6 Eco?",
  "Bagaimana cara charging di rumah?",
  "Apa saja syarat garansinya?",
];

function formatTanggal(dateStr: string | null | undefined): string {
  if (!dateStr) return "tanggal belum tersedia";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function formatJam(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function kategoriLabel(kategori: string | null): { text: string; className: string } | null {
  if (kategori === "tidak_tahu") {
    return {
      text: "Tidak ada dasar di dokumen",
      className:
        "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    };
  }
  if (kategori === "ditolak") {
    return {
      text: "Di luar topik",
      className: "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    };
  }
  if (kategori === "terjawab") {
    return {
      text: "Berdasarkan dokumen",
      className:
        "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    };
  }
  return null;
}

export function ChatClient({
  initialSessions,
  initialSessionId,
  initialMessages,
  dealers,
}: {
  initialSessions: ChatSessionSummary[];
  initialSessionId: string | null;
  initialMessages: ChatMessageItem[];
  dealers: DealerOption[];
}) {
  const [sessions, setSessions] = useState<ChatSessionSummary[]>(initialSessions);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(initialSessionId);
  const [messages, setMessages] = useState<ChatMessageItem[]>(initialMessages);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [sentId, setSentId] = useState<string | null>(null);
  const sentTimer = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newConsent, setNewConsent] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [salesOpen, setSalesOpen] = useState(false);
  const [salesDealerId, setSalesDealerId] = useState("");
  const [salesConsent, setSalesConsent] = useState(false);
  const [salesSubmitting, setSalesSubmitting] = useState(false);
  const [salesError, setSalesError] = useState<string | null>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const activeConsent = activeSession ? activeSession.consent_followup : newConsent;
  const busy = sending || loadingSessionId !== null;

  // Gulir otomatis ke pesan terbaru seperti aplikasi chat pada umumnya.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

  // Pesan sesi terakhir dimuat di client setelah halaman tampil (tidak
  // memblokir render server halaman pembeli).
  const initialLoadRef = useRef(false);
  useEffect(() => {
    if (initialLoadRef.current) return;
    initialLoadRef.current = true;
    if (activeSessionId && messages.length === 0) {
      void selectSession(activeSessionId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function selectSession(id: string) {
    if (id === activeSessionId && messages.length > 0) return;
    setLoadingSessionId(id);
    setError(null);
    try {
      const res = await fetch(`/api/chat/sessions/${id}`);
      const data = (await res.json().catch(() => ({}))) as Partial<MessageResponse>;
      if (!res.ok) {
        throw new Error(data.error ?? "Gagal memuat percakapan.");
      }
      setMessages(data.messages ?? []);
      setActiveSessionId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat percakapan.");
    } finally {
      setLoadingSessionId(null);
    }
  }

  function startNewConversation() {
    setActiveSessionId(null);
    setMessages([]);
    setError(null);
    setBanner(null);
    setNewConsent(false);
  }

  async function sendMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    setSending(true);
    setError(null);
    setBanner(null);
    setPendingText(text);
    setInput("");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId ?? undefined,
          message: text,
          consent: activeSessionId ? undefined : newConsent,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<ChatResponse>;

      if (!res.ok) {
        // 502 bisa membawa sesi + pesan pengguna yang sudah tersimpan.
        if (data.sessionId && data.userMessage) {
          const sid = data.sessionId;
          const um = data.userMessage;
          setActiveSessionId(sid);
          setMessages((prev) => (prev.some((m) => m.id === um.id) ? prev : [...prev, um]));
          setSessions((prev) => {
            if (prev.some((s) => s.id === sid)) return prev;
            return [
              {
                id: sid,
                judul: text.slice(0, 80),
                consent_followup: Boolean(data.consent),
                created_at: um.created_at,
                updated_at: um.created_at,
              },
              ...prev,
            ];
          });
          setPendingText(null);
          setSentId(um.id);
        }
        throw new Error(data.error ?? "Gagal mengirim pesan.");
      }

      if (!data.sessionId || !data.userMessage || !data.assistantMessage) {
        throw new Error("Respons server tidak lengkap.");
      }

      const sid = data.sessionId;
      const userMessage = data.userMessage;
      const assistantMessage = data.assistantMessage;

      setMessages((prev) => [...prev, userMessage, assistantMessage]);
      setPendingText(null);
      setSentId(userMessage.id);
      if (sentTimer.current) window.clearTimeout(sentTimer.current);
      sentTimer.current = window.setTimeout(() => setSentId(null), 2400);
      setActiveSessionId(sid);
      setSessions((prev) => {
        const exists = prev.some((s) => s.id === sid);
        if (!exists) {
          return [
            {
              id: sid,
              judul: text.slice(0, 80),
              consent_followup: Boolean(data.consent),
              created_at: userMessage.created_at,
              updated_at: assistantMessage.created_at,
            },
            ...prev,
          ];
        }
        return prev
          .map((s) =>
            s.id === sid ? { ...s, updated_at: assistantMessage.created_at } : s,
          )
          .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
      });
    } catch (err) {
      // Kembalikan teks ke kotak input bila pengiriman gagal total.
      setInput((prev) => (prev ? prev : text));
      setError(err instanceof Error ? err.message : "Gagal mengirim pesan.");
    } finally {
      setSending(false);
      setPendingText(null);
    }
  }

  function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.currentTarget.form?.requestSubmit();
    }
  }

  function openSalesDialog() {
    setSalesError(null);
    setSalesDealerId("");
    setSalesConsent(false);
    setSalesOpen(true);
  }

  function closeSalesDialog() {
    if (salesSubmitting) return;
    setSalesOpen(false);
  }

  async function submitSalesRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSalesError(null);
    if (!salesDealerId) {
      setSalesError("Dealer wajib dipilih.");
      return;
    }
    if (!salesConsent) {
      setSalesError("Persetujuan dihubungi sales wajib dicentang.");
      return;
    }
    if (!activeSessionId) {
      setSalesError("Kirim minimal satu pesan terlebih dahulu sebelum meminta dihubungi sales.");
      return;
    }
    setSalesSubmitting(true);
    try {
      const res = await fetch("/api/chat/sales-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId,
          dealerId: salesDealerId,
          consent: salesConsent,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        dealer?: { id: string; nama: string };
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "Gagal mengirim permintaan.");
      }
      const namaDealer = data.dealer?.nama ?? "dealer pilihan Anda";
      setSalesOpen(false);
      setBanner(
        `Permintaan Anda telah dikirim ke ${namaDealer}. Sales dealer tersebut akan menghubungi Anda.`,
      );
    } catch (err) {
      setSalesError(err instanceof Error ? err.message : "Gagal mengirim permintaan.");
    } finally {
      setSalesSubmitting(false);
    }
  }
  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      {/* Toolbar percakapan */}
      <div className="flex shrink-0 items-center gap-1 border-b border-zinc-200 px-2 py-1.5">
        <div className="min-w-0 flex-1 px-1">
          <p
            className="truncate text-sm font-semibold text-ink"
            title={activeSession?.judul?.trim() || "Percakapan baru"}
          >
            {activeSession?.judul?.trim() || "Percakapan baru"}
          </p>
          {activeSession && activeConsent ? (
            <p className="text-[11px] leading-4 text-emerald-700">
              Diizinkan untuk ditindaklanjuti sales
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          aria-label="Riwayat percakapan"
          aria-expanded={showHistory}
          title="Riwayat percakapan"
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
            showHistory
              ? "border-[#1d4ed8] bg-blue-50 text-[#1d4ed8]"
              : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-[18px] w-[18px]">
            <path
              d="M12 8v4l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3.5 4.5V9H8"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => {
            startNewConversation();
            setShowHistory(false);
          }}
          disabled={busy}
          aria-label="Percakapan baru"
          title="Percakapan baru"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-[18px] w-[18px]">
            <path
              d="M12 5v14M5 12h14"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button
          type="button"
          onClick={openSalesDialog}
          disabled={!activeSessionId}
          aria-label="Minta dihubungi sales"
          title={
            activeSessionId
              ? activeConsent
                ? "Minta dihubungi sales"
                : "Minta dihubungi sales (sesi ini belum mengizinkan follow-up)"
              : "Kirim minimal satu pesan terlebih dahulu"
          }
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-4 w-4">
            <path
              d="M4.5 7.5A2.5 2.5 0 0 1 7 5h10a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 17 16H9l-4.5 3.5V7.5Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <path d="M8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          Sales
        </button>
      </div>

      {/* Riwayat percakapan (dropdown) */}
      {showHistory ? (
        <div className="max-h-48 shrink-0 overflow-y-auto border-b border-zinc-200 bg-zinc-50 p-2">
          {sessions.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-zinc-500">
              Belum ada percakapan tersimpan.
            </p>
          ) : (
            <ul className="space-y-1">
              {sessions.map((s) => {
                const active = s.id === activeSessionId;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowHistory(false);
                        void selectSession(s.id);
                      }}
                      disabled={busy}
                      aria-current={active ? "true" : undefined}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors disabled:opacity-60 ${
                        active
                          ? "bg-blue-50 font-medium text-[#1d4ed8]"
                          : "text-zinc-700 hover:bg-zinc-200/60"
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {s.judul?.trim() || "Percakapan tanpa judul"}
                      </span>
                      <span className="shrink-0 text-[11px] font-normal text-zinc-500">
                        {loadingSessionId === s.id ? "Memuat…" : formatTanggal(s.updated_at)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}

      {/* Area pesan */}
      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-zinc-50/70 px-3 py-3"
        aria-live="polite"
      >
        {banner ? (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            {banner}
          </p>
        ) : null}

        {loadingSessionId ? (
          <p className="py-6 text-center text-sm text-zinc-500">Memuat percakapan…</p>
        ) : messages.length === 0 && !sending ? (
          <div className="flex h-full flex-col items-center justify-center px-1 py-3 text-center">
            <span
              aria-hidden="true"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1d4ed8] text-base font-bold text-white"
            >
              V
            </span>
            <p className="mt-3 text-base font-semibold tracking-tight text-ink">
              Ada yang bisa dibantu?
            </p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-zinc-500">
              Tanya harga, spesifikasi, garansi, atau promo VinFast. Jawaban diambil dari
              dokumen resmi.
            </p>
            <div className="mt-4 grid w-full gap-2">
              {SARAN_PERTANYAAN.map((saran) => (
                <button
                  key={saran}
                  type="button"
                  onClick={() => {
                    setInput(saran);
                    inputRef.current?.focus();
                  }}
                  disabled={sending}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-left text-sm text-zinc-700 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-[#1d4ed8] disabled:opacity-60"
                >
                  {saran}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((m) => {
          if (m.role === "user") {
            return (
              <div key={m.id} className="vf-bubble-in flex flex-col items-end">
                <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#1d4ed8] px-3.5 py-2.5 text-sm leading-6 text-white">
                  {m.isi}
                </div>
                {sentId === m.id ? (
                  <span className="vf-sent-pop mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-3 w-3">
                      <path
                        d="M3 8.5 6.5 12 13 4.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Terkirim
                  </span>
                ) : null}
              </div>
            );
          }

          const badge =
            m.kategori_jawaban === "terjawab" && m.sumber.length === 0
              ? null
              : kategoriLabel(m.kategori_jawaban);
          return (
            <div key={m.id} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-[#1d4ed8]"
              >
                V
              </span>
              <div className="min-w-0 max-w-[88%] rounded-2xl rounded-tl-md border border-zinc-200 bg-white px-3.5 py-2.5 text-sm leading-6 text-zinc-800 shadow-sm">
                {badge ? (
                  <span
                    className={`mb-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                  >
                    {badge.text}
                  </span>
                ) : null}
                <p className="whitespace-pre-wrap break-words">{m.isi}</p>

                {m.sumber.length > 0 ? (
                  <details className="mt-2 rounded-lg border border-zinc-100 bg-zinc-50 px-2.5 py-1.5">
                    <summary className="cursor-pointer text-xs font-medium text-zinc-600 select-none">
                      Sumber ({m.sumber.length})
                    </summary>
                    <ul className="mt-1.5 space-y-1.5">
                      {m.sumber.map((s) => (
                        <li key={`${m.id}-${s.label}-${s.id}`} className="text-xs leading-5">
                          <span className="font-semibold text-[#1d4ed8]">[{s.label}]</span>{" "}
                          <a
                            href={s.url_sumber}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-zinc-800 underline underline-offset-2 hover:text-[#1d4ed8]"
                          >
                            {s.judul}
                          </a>
                          <span className="block text-[11px] text-zinc-500">
                            Diambil {formatTanggal(s.tanggal_ambil)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}

                {m.kategori_jawaban === "tidak_tahu" ? (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Link
                      href="/booking"
                      className="vf-btn vf-btn-primary !min-h-8 !px-2.5 !py-1 !text-xs"
                    >
                      Booking test drive
                    </Link>
                    <button
                      type="button"
                      onClick={openSalesDialog}
                      disabled={!activeSessionId}
                      className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Minta dihubungi sales
                    </button>
                  </div>
                ) : null}

                <p className="mt-1.5 text-[11px] leading-4 text-zinc-500">
                  {formatJam(m.created_at)}
                </p>
              </div>
            </div>
          );
        })}

        {pendingText ? (
          <div className="vf-bubble-in flex flex-col items-end" aria-live="polite">
            <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#1d4ed8] px-3.5 py-2.5 text-sm leading-6 text-white opacity-80">
              {pendingText}
            </div>
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500">
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="vf-fly h-3.5 w-3.5">
                <path
                  d="M4.5 12 19.5 5l-4 14-3.5-5.5L4.5 12Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
              Mengirim…
            </span>
          </div>
        ) : null}

        {sending ? (
          <div className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-[#1d4ed8]"
            >
              V
            </span>
            <div className="rounded-2xl rounded-tl-md border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-500 shadow-sm">
              <span className="inline-flex items-center gap-1.5">
                Mencari jawaban
                <span className="inline-flex gap-0.5" aria-hidden="true">
                  <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.2s]" />
                  <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.1s]" />
                  <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-400" />
                </span>
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Input pesan */}
      <form onSubmit={sendMessage} className="shrink-0 border-t border-zinc-200 bg-white px-2.5 pb-2 pt-2">
        {activeSessionId === null && messages.length === 0 ? (
          <label className="mb-2 flex items-start gap-2 px-1 text-[11px] leading-4 text-zinc-600">
            <input
              type="checkbox"
              checked={newConsent}
              onChange={(e) => setNewConsent(e.target.checked)}
              disabled={sending}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-zinc-300 accent-[#1d4ed8]"
            />
            <span>Izinkan chat ini ditindaklanjuti sales (opsional).</span>
          </label>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-5 text-red-700"
          >
            {error}
          </p>
        ) : null}

        <div className="flex items-end gap-2">
          <label htmlFor="chat-message" className="sr-only">
            Tulis pertanyaan
          </label>
          <textarea
            ref={inputRef}
            id="chat-message"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            rows={1}
            maxLength={1000}
            required
            disabled={sending}
            placeholder="Tulis pertanyaan tentang VinFast…"
            className="max-h-28 min-h-[44px] flex-1 resize-none rounded-2xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm leading-5 text-ink outline-none transition-colors placeholder:text-zinc-400 focus:border-[#1d4ed8] focus:ring-2 focus:ring-[#1d4ed8]/15 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || input.trim() === ""}
            aria-label="Kirim pesan"
            title="Kirim pesan (Enter)"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1d4ed8] text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
              <path
                d="M4.5 12 19.5 5l-4 14-3.5-5.5L4.5 12Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        <p className="mt-1.5 text-center text-[11px] leading-4 text-zinc-500">
          {AI_DISCLAIMER} Maks. 20 pesan/jam.
        </p>
      </form>

      {/* Dialog Minta dihubungi sales */}
      {salesOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSalesDialog();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sales-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"
          >
            <h2 id="sales-dialog-title" className="text-lg font-semibold tracking-tight text-ink">
              Minta dihubungi sales
            </h2>
            <p className="mt-1 text-sm leading-6 text-zinc-600">
              Pilih dealer yang ingin Anda hubungi. Sales dari dealer tersebut akan menerima
              permintaan dan data sesi chat ini.
            </p>

            <form onSubmit={submitSalesRequest} className="mt-4 space-y-4" noValidate>
              <div>
                <label htmlFor="sales-dealer" className="mb-1 block text-sm font-medium text-zinc-800">
                  Dealer <span className="text-red-600">*</span>
                </label>
                {dealers.length === 0 ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    Belum ada dealer aktif yang tersedia.
                  </p>
                ) : (
                  <select
                    id="sales-dealer"
                    value={salesDealerId}
                    onChange={(e) => setSalesDealerId(e.target.value)}
                    required
                    disabled={salesSubmitting}
                    className="vf-input"
                  >
                    <option value="">— Pilih dealer —</option>
                    {dealers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nama} ({d.kota})
                      </option>
                    ))}
                  </select>
                )}
                <p className="mt-1 text-xs text-zinc-500">
                  Dealer berlabel &ldquo;dummy&rdquo; adalah data simulasi.
                </p>
              </div>

              <label className="flex items-start gap-2 text-sm leading-6 text-zinc-700">
                <input
                  type="checkbox"
                  checked={salesConsent}
                  onChange={(e) => setSalesConsent(e.target.checked)}
                  disabled={salesSubmitting}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-zinc-300 accent-[#1d4ed8]"
                />
                <span>
                  Saya setuju dihubungi sales dan data sesi chat ini boleh digunakan untuk
                  menindaklanjuti permintaan saya. <span className="text-red-600">*</span>
                </span>
              </label>

              {salesError ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                >
                  {salesError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeSalesDialog}
                  disabled={salesSubmitting}
                  className="vf-btn vf-btn-outline disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={salesSubmitting || dealers.length === 0}
                  className="vf-btn vf-btn-primary disabled:cursor-not-allowed"
                >
                  {salesSubmitting ? "Mengirim…" : "Kirim permintaan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
