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

type ChatView = "home" | "conversations" | "chat";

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

/** Waktu ringkas untuk daftar percakapan: jam hari ini, "kemarin", atau tanggal. */
function formatWaktuList(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const fmtTanggal = (d: Date) =>
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(d);
  const hariIni = fmtTanggal(now);
  if (fmtTanggal(date) === hariIni) return formatJam(dateStr);
  const kemarin = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (fmtTanggal(date) === fmtTanggal(kemarin)) return "kemarin";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function kategoriLabel(kategori: string | null): { text: string; className: string } | null {
  if (kategori === "tidak_tahu") {
    return {
      text: "Tidak ada dasar di dokumen",
      className: "bg-amber-100 text-amber-800",
    };
  }
  if (kategori === "ditolak") {
    return {
      text: "Di luar topik",
      className: "bg-zinc-200 text-zinc-700",
    };
  }
  if (kategori === "terjawab") {
    return {
      text: "Berdasarkan dokumen",
      className: "bg-emerald-100 text-emerald-800",
    };
  }
  return null;
}

function LogoAvatar({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#1d4ed8] text-sm font-bold text-white ring-2 ring-white/30 ${className}`}
    >
      V
    </span>
  );
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
      <path
        d="M14.5 5.5 8 12l6.5 6.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ExpandIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-[18px] w-[18px]">
      <path
        d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChatClient({
  initialSessions,
  initialSessionId,
  initialMessages,
  dealers,
  hasDocuments = true,
  expanded = false,
  onToggleExpand,
  onClose,
}: {
  initialSessions: ChatSessionSummary[];
  initialSessionId: string | null;
  initialMessages: ChatMessageItem[];
  dealers: DealerOption[];
  hasDocuments?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
  onClose: () => void;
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
  const [view, setView] = useState<ChatView>("home");
  const [chatBack, setChatBack] = useState<"home" | "conversations">("home");
  const [clearMenuOpen, setClearMenuOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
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
  const latest = sessions[0] ?? null;

  // Gulir otomatis ke pesan terbaru seperti aplikasi chat pada umumnya.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending, view]);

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

  function bukaPercakapan(id: string, dari: "home" | "conversations") {
    setChatBack(dari);
    setView("chat");
    void selectSession(id);
  }

  function startNewConversation() {
    setActiveSessionId(null);
    setMessages([]);
    setError(null);
    setBanner(null);
    setNewConsent(false);
    setInput("");
  }

  function mulaiPercakapanBaru() {
    startNewConversation();
    setChatBack("home");
    setView("chat");
  }

  async function clearHistory() {
    if (clearing) return;
    setClearing(true);
    setClearError(null);
    try {
      const res = await fetch("/api/chat/sessions", { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? "Gagal menghapus riwayat chat.");
      }
      setSessions([]);
      setActiveSessionId(null);
      setMessages([]);
      setBanner(null);
      setError(null);
      setNewConsent(false);
      setClearMenuOpen(false);
    } catch (err) {
      setClearError(err instanceof Error ? err.message : "Gagal menghapus riwayat chat.");
    } finally {
      setClearing(false);
    }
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

  // ---------------------------------------------------------------- HOME ---
  if (view === "home") {
    const previewSumber =
      latest && activeSessionId === latest.id && messages.length > 0
        ? messages[messages.length - 1]
        : null;
    const preview = latest
      ? (previewSumber?.isi ?? latest.judul?.trim() ?? "Percakapan tanpa judul")
      : "";

    return (
      <div className="flex h-full min-h-0 flex-col bg-[#f7f8fa] text-ink">
        <div className="min-h-0 flex-1 overflow-hidden px-5 pb-4 pt-7">
          <h2 className="text-[24px] font-bold leading-tight tracking-tight text-ink">
            Welcome to VinFast Cocok
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            Silakan chat dengan kami jika butuh bantuan. Kami siap membantu perjalanan
            mobil listrik VinFast Anda.
          </p>

          <div className="mt-6 rounded-2xl bg-white p-3.5 text-ink shadow-[0_2px_10px_rgba(16,24,40,0.04)]">
            {latest ? (
              <>
                <button
                  type="button"
                  onClick={() => bukaPercakapan(latest.id, "home")}
                  disabled={busy}
                  className="flex w-full items-start gap-3 text-left disabled:opacity-60"
                >
                  <LogoAvatar className="h-10 w-10" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-ink">
                        VinFast Cocok
                      </span>
                      <span className="shrink-0 text-[11px] font-medium text-zinc-500">
                        {loadingSessionId === latest.id
                          ? "Memuat…"
                          : formatWaktuList(latest.updated_at)}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-sm leading-5 text-zinc-700">
                      {preview}
                    </span>
                  </span>
                </button>
                <div className="mt-2.5 border-t border-zinc-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setView("conversations")}
                    className="flex w-full items-center justify-center gap-1.5 text-sm font-semibold text-zinc-600 transition-colors hover:text-ink"
                  >
                    Percakapan ({sessions.length})
                    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-4 w-4">
                      <path
                        d="m9.5 6 6 6-6 6"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </div>
              </>
            ) : (
              <p className="py-1 text-center text-sm leading-6 text-zinc-500">
                Belum ada percakapan tersimpan. Mulai percakapan baru untuk bertanya seputar
                mobil listrik VinFast.
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-zinc-100 bg-white px-5 pb-4 pt-3">
          <button
            type="button"
            onClick={mulaiPercakapanBaru}
            disabled={sending}
            className="w-full rounded-xl bg-[#1d4ed8] px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mulai percakapan baru
          </button>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------- CONVERSATIONS ---
  if (view === "conversations") {
    return (
      <div className="relative flex h-full min-h-0 flex-col bg-white text-ink">
        <header className="flex shrink-0 items-center gap-1 px-3 py-3">
          <button
            type="button"
            onClick={() => setView("home")}
            aria-label="Kembali"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            <ArrowLeftIcon />
          </button>
          <h2 className="min-w-0 flex-1 truncate px-1 text-base font-semibold text-ink">
            Percakapan
          </h2>
          <button
            type="button"
            onClick={() => {
              setClearError(null);
              setClearMenuOpen((v) => !v);
            }}
            aria-label="Opsi riwayat chat"
            aria-expanded={clearMenuOpen}
            aria-haspopup="menu"
            title="Opsi riwayat chat"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5">
              <circle cx="5" cy="12" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="19" cy="12" r="1.8" />
            </svg>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup chatbot"
            title="Tutup"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            <ChevronDownIcon />
          </button>
        </header>

        {clearMenuOpen ? (
          <>
            <button
              type="button"
              aria-label="Tutup menu"
              onClick={() => setClearMenuOpen(false)}
              className="absolute inset-0 z-10 cursor-default"
            />
            <div
              role="menu"
              aria-label="Opsi riwayat chat"
              className="absolute right-10 top-12 z-20 w-52 rounded-xl bg-white p-1.5 shadow-[0_12px_32px_rgba(16,24,40,0.14)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={clearHistory}
                disabled={clearing || sessions.length === 0}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-4 w-4 shrink-0">
                  <path
                    d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2A1.5 1.5 0 0 0 8.8 20.5h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7M10 11v5.5M14 11v5.5"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {clearing ? "Menghapus…" : "Hapus riwayat chat"}
              </button>
              {clearError ? (
                <p role="alert" className="px-3 pb-1.5 text-xs leading-4 text-red-600">
                  {clearError}
                </p>
              ) : null}
            </div>
          </>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-3 pt-2">
          {sessions.length === 0 ? (
            <p className="px-2 py-10 text-center text-sm text-zinc-500">
              Belum ada percakapan tersimpan.
            </p>
          ) : (
            <ul className="space-y-3">
              {sessions.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => bukaPercakapan(s.id, "conversations")}
                    disabled={busy}
                    aria-current={s.id === activeSessionId ? "true" : undefined}
                    className={`flex w-full items-start gap-3 rounded-2xl bg-white p-4 text-left transition-shadow disabled:opacity-60 ${
                      s.id === activeSessionId
                        ? "shadow-[0_6px_20px_rgba(16,24,40,0.1)]"
                        : "shadow-[0_2px_10px_rgba(16,24,40,0.04)] hover:shadow-[0_6px_20px_rgba(16,24,40,0.08)]"
                    }`}
                  >
                    <LogoAvatar className="h-10 w-10" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink">
                          VinFast Cocok
                        </span>
                        <span className="shrink-0 text-[11px] font-medium text-zinc-500">
                          {loadingSessionId === s.id ? "Memuat…" : formatWaktuList(s.updated_at)}
                        </span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-sm leading-5 text-zinc-700">
                        {s.judul?.trim() || "Percakapan tanpa judul"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="shrink-0 border-t border-zinc-100 px-5 pb-5 pt-4">
          <button
            type="button"
            onClick={mulaiPercakapanBaru}
            disabled={sending}
            className="w-full rounded-xl bg-[#1d4ed8] px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Mulai percakapan baru
          </button>
        </div>

        {renderSalesDialog()}
      </div>
    );
  }

  // ---------------------------------------------------------------- CHAT ---
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-ink">
      <header className="shrink-0 bg-[#1d4ed8] px-3 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setView(chatBack)}
            aria-label="Kembali"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
          >
            <ArrowLeftIcon />
          </button>
          <LogoAvatar className="h-10 w-10 ring-white/40" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-5 text-white">VinFast Cocok</p>
            <p className="truncate text-[11px] leading-4 text-white/80">
              Kami akan membalas secepat mungkin.
            </p>
          </div>
          {onToggleExpand ? (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={expanded ? "Perkecil chatbot" : "Perbesar chatbot"}
              aria-pressed={expanded}
              title={expanded ? "Perkecil" : "Perbesar"}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
            >
              <ExpandIcon />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup chatbot"
            title="Tutup"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
          >
            <ChevronDownIcon />
          </button>
        </div>
      </header>

      {/* Baris aksi cepat */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200 px-4 py-2.5">
        <button
          type="button"
          onClick={openSalesDialog}
          disabled={!activeSessionId}
          title={
            activeSessionId
              ? activeConsent
                ? "Minta dihubungi sales"
                : "Minta dihubungi sales (sesi ini belum mengizinkan follow-up)"
              : "Kirim minimal satu pesan terlebih dahulu"
          }
          className="text-xs font-semibold text-ink underline decoration-zinc-400 underline-offset-4 transition-colors hover:decoration-ink disabled:cursor-not-allowed disabled:text-zinc-400 disabled:no-underline"
        >
          Minta dihubungi sales
        </button>
        {activeSession && activeConsent ? (
          <span className="truncate text-[10px] font-medium text-emerald-700">
            Diizinkan ditindaklanjuti sales
          </span>
        ) : null}
      </div>

      {!hasDocuments ? (
        <p
          role="status"
          className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs leading-5 text-amber-800"
        >
          Dokumen resmi belum tersedia. Chatbot akan menjawab belum menemukan informasi sampai
          dokumen ditambahkan dan diindeks.
        </p>
      ) : null}

      {/* Area pesan */}
      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-white px-4 py-4"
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
          <>
            <div className="flex items-end gap-2">
              <LogoAvatar className="h-7 w-7" />
              <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-[#e4e9f1] px-3.5 py-3 text-sm leading-6 text-zinc-800">
                Halo! Saya asisten VinFast Cocok. Tanyakan harga, spesifikasi, garansi, atau promo
                mobil listrik VinFast — jawaban diambil dari dokumen resmi.
              </div>
            </div>
            <div className="space-y-2 pt-1">
              {SARAN_PERTANYAAN.map((saran) => (
                <button
                  key={saran}
                  type="button"
                  onClick={() => {
                    setInput(saran);
                    inputRef.current?.focus();
                  }}
                  disabled={sending}
                  className="block w-full rounded-xl bg-white px-3.5 py-2.5 text-left text-sm text-zinc-700 shadow-[0_2px_10px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_6px_18px_rgba(16,24,40,0.08)] disabled:opacity-60"
                >
                  {saran}
                </button>
              ))}
            </div>
          </>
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
                ) : (
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-500">
                    {formatJam(m.created_at)}
                    <svg viewBox="0 0 18 12" fill="none" aria-hidden="true" className="h-2.5 w-3.5">
                      <path
                        d="M1.5 6.5 4 9l4.5-5.5M7 6.5 9.5 9 14 3.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                )}
              </div>
            );
          }

          const badge =
            m.kategori_jawaban === "terjawab" && m.sumber.length === 0
              ? null
              : kategoriLabel(m.kategori_jawaban);
          return (
            <div key={m.id} className="flex items-end gap-2">
              <LogoAvatar className="h-7 w-7" />
              <div className="min-w-0 max-w-[85%]">
                <div className="rounded-2xl rounded-bl-md bg-[#e4e9f1] px-3.5 py-3 text-sm leading-6 text-zinc-800">
                  {badge ? (
                    <span
                      className={`mb-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                    >
                      {badge.text}
                    </span>
                  ) : null}
                  <p className="whitespace-pre-wrap break-words">{m.isi}</p>

                  {m.sumber.length > 0 ? (
                    <details className="mt-2 rounded-xl bg-white/70 px-2.5 py-1.5 shadow-[0_1px_4px_rgba(16,24,40,0.04)]">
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
                        className="rounded-lg bg-[#5b5b5b] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#4a4a4a]"
                      >
                        Booking test drive
                      </Link>
                      <button
                        type="button"
                        onClick={openSalesDialog}
                        disabled={!activeSessionId}
                        className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-[0_1px_5px_rgba(16,24,40,0.08)] transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Minta dihubungi sales
                      </button>
                    </div>
                  ) : null}
                </div>
                <p className="mt-1 text-[11px] leading-4 text-zinc-500">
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
          <div className="flex items-end gap-2">
            <LogoAvatar className="h-7 w-7" />
            <div className="rounded-2xl rounded-bl-md bg-[#e4e9f1] px-3.5 py-3 text-sm text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                Mencari jawaban
                <span className="inline-flex gap-0.5" aria-hidden="true">
                  <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-500 [animation-delay:-0.2s]" />
                  <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-500 [animation-delay:-0.1s]" />
                  <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-500" />
                </span>
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Input pesan */}
      <form onSubmit={sendMessage} className="shrink-0 bg-white px-3 pb-3 pt-1">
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={mulaiPercakapanBaru}
            disabled={busy}
            aria-label="Percakapan baru"
            title="Percakapan baru"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="h-5 w-5">
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <div className="flex min-h-[46px] min-w-0 flex-1 items-center rounded-full bg-white pl-4 pr-1.5 shadow-[0_2px_10px_rgba(16,24,40,0.06)]">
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
              placeholder="Tulis pesan…"
              className="vf-no-focus-ring max-h-28 min-h-[42px] min-w-0 flex-1 resize-none border-0 bg-transparent py-2.5 text-sm leading-5 text-ink outline-none placeholder:text-zinc-400 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || input.trim() === ""}
              aria-label="Kirim pesan"
              title="Kirim pesan (Enter)"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#1d4ed8] p-0 text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400"
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="block h-[17px] w-[17px] translate-x-px">
                <path
                  d="M4.5 12 19.5 5l-4 14-3.5-5.5L4.5 12Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        </div>
        <p className="mt-1.5 text-center text-[10px] leading-4 text-zinc-500">
          {AI_DISCLAIMER} Maks. 20 pesan/jam.
        </p>
      </form>

      {renderSalesDialog()}
    </div>
  );

  function renderSalesDialog() {
    if (!salesOpen) return null;
    return (
      <div
        className="fixed inset-0 z-[160] flex items-end justify-center bg-black/40 p-4 sm:items-center"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeSalesDialog();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sales-dialog-title"
          className="w-full max-w-md rounded-2xl bg-white p-5 text-ink shadow-[0_24px_60px_-20px_rgba(16,24,40,0.35)]"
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
                Daftar dealer sampel resmi VinFast di Indonesia.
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
    );
  }
}
