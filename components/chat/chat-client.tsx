"use client";

import Link from "next/link";
import { useState, type FormEvent, type KeyboardEvent } from "react";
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

const bubbleAssistant =
  "rounded-2xl rounded-tl-sm border border-zinc-200 bg-white px-4 py-3 text-sm leading-6 text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";
const bubbleUser =
  "ml-auto max-w-[90%] rounded-sm bg-ink px-4 py-3 text-sm leading-6 whitespace-pre-wrap text-white";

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
  const [error, setError] = useState<string | null>(null);
  const [newConsent, setNewConsent] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const [salesOpen, setSalesOpen] = useState(false);
  const [salesDealerId, setSalesDealerId] = useState("");
  const [salesConsent, setSalesConsent] = useState(false);
  const [salesSubmitting, setSalesSubmitting] = useState(false);
  const [salesError, setSalesError] = useState<string | null>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const activeConsent = activeSession ? activeSession.consent_followup : newConsent;
  const busy = sending || loadingSessionId !== null;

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
          setInput("");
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
      setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pesan.");
    } finally {
      setSending(false);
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
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Sidebar sesi */}
      <aside className="rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
        <button
          type="button"
          onClick={startNewConversation}
          disabled={busy}
          className="vf-btn vf-btn-primary w-full disabled:cursor-not-allowed"
        >
          + Percakapan baru
        </button>
        <p className="mt-4 mb-1 px-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Riwayat percakapan
        </p>
        {sessions.length === 0 ? (
          <p className="px-1 text-xs leading-5 text-zinc-500">
            Belum ada percakapan. Mulai dengan mengetik pertanyaan.
          </p>
        ) : (
          <ul className="max-h-72 space-y-1 overflow-y-auto lg:max-h-[460px]">
            {sessions.map((s) => {
              const active = s.id === activeSessionId;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => selectSession(s.id)}
                    disabled={busy}
                    aria-current={active ? "true" : undefined}
                    className={
                      active
                        ? "w-full rounded-lg bg-emerald-50 px-3 py-2 text-left text-sm font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                        : "w-full rounded-lg px-3 py-2 text-left text-sm text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    }
                  >
                    <span className="line-clamp-2 break-words">
                      {s.judul?.trim() || "Percakapan tanpa judul"}
                    </span>
                    <span className="mt-0.5 block text-xs font-normal text-zinc-500">
                      {loadingSessionId === s.id
                        ? "Memuat…"
                        : formatTanggal(s.updated_at)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      {/* Panel percakapan */}
      <div className="flex min-h-[560px] flex-col rounded-2xl border border-zinc-200 bg-zinc-100/60 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {activeSession?.judul?.trim() || "Percakapan baru"}
            </p>
            <p className="text-xs text-zinc-500">
              {activeConsent
                ? "Sesi ini diizinkan untuk ditindaklanjuti sales."
                : "Sesi ini tidak diizinkan untuk ditindaklanjuti sales."}
            </p>
          </div>
          <button
            type="button"
            onClick={openSalesDialog}
            disabled={!activeSessionId}
            title={
              activeSessionId
                ? "Minta dihubungi sales"
                : "Kirim minimal satu pesan terlebih dahulu"
            }
            className="rounded-lg border border-emerald-600 px-3 py-1.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:text-zinc-400 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950 dark:disabled:border-zinc-700 dark:disabled:text-zinc-600"
          >
            Minta dihubungi sales
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
          {banner ? (
            <p
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
            >
              {banner}
            </p>
          ) : null}

          {messages.length === 0 && !sending ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-5 text-sm leading-6 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
              <p className="font-medium text-zinc-900 dark:text-zinc-100">
                Mulai percakapan
              </p>
              <p className="mt-1">
                Contoh pertanyaan: &ldquo;Berapa jarak tempuh VF 5?&rdquo;,
                &ldquo;Bagaimana cara charging di rumah?&rdquo;, atau &ldquo;Apa
                saja syarat garansinya?&rdquo;
              </p>
              <p className="mt-2 text-xs text-zinc-500">
                Jawaban hanya berdasarkan dokumen resmi yang tersedia. Harga,
                promo, dan garansi yang tidak tertulis di dokumen tidak akan
                dikarang.
              </p>
            </div>
          ) : null}

          {messages.map((m) => {
            if (m.role === "user") {
              return (
                <div key={m.id} className={bubbleUser}>
                  {m.isi}
                </div>
              );
            }
            const badge = kategoriLabel(m.kategori_jawaban);
            return (
              <div key={m.id} className={`max-w-[95%] ${bubbleAssistant}`}>
                {badge ? (
                  <span
                    className={`mb-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}
                  >
                    {badge.text}
                  </span>
                ) : null}
                <p className="whitespace-pre-wrap break-words">{m.isi}</p>

                {m.sumber.length > 0 ? (
                  <div className="mt-3 border-t border-zinc-200 pt-2 dark:border-zinc-700">
                    <p className="text-xs font-semibold text-zinc-500">Sumber</p>
                    <ul className="mt-1 space-y-1">
                      {m.sumber.map((s) => (
                        <li key={`${m.id}-${s.label}-${s.id}`} className="text-xs leading-5">
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            [{s.label}]
                          </span>{" "}
                          <a
                            href={s.url_sumber}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-zinc-800 underline underline-offset-2 hover:text-emerald-700 dark:text-zinc-200 dark:hover:text-emerald-400"
                          >
                            {s.judul}
                          </a>
                          <span className="text-zinc-500">
                            {" "}
                            — diambil {formatTanggal(s.tanggal_ambil)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {m.kategori_jawaban === "tidak_tahu" ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href="/booking"
                      className="vf-btn vf-btn-primary !min-h-7 !px-2.5 !py-1 !text-xs"
                    >
                      Booking test drive
                    </Link>
                    <button
                      type="button"
                      onClick={openSalesDialog}
                      disabled={!activeSessionId}
                      className="rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:text-zinc-400 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
                    >
                      Minta dihubungi sales
                    </button>
                  </div>
                ) : null}

                <p className="mt-2 text-[11px] text-zinc-400">
                  {formatJam(m.created_at)}
                  {m.kategori_jawaban === "terjawab" ? " · " + AI_DISCLAIMER : ""}
                </p>
              </div>
            );
          })}

          {sending ? (
            <div className="max-w-[95%] rounded-2xl rounded-tl-sm border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900">
              Mencari jawaban di dokumen resmi…
            </div>
          ) : null}
        </div>

        {error ? (
          <p
            role="alert"
            className="mx-4 mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
          >
            {error}
          </p>
        ) : null}

        <form
          onSubmit={sendMessage}
          className="border-t border-zinc-200 bg-white px-4 py-3"
        >
          <div className="mb-3 flex flex-wrap gap-2" aria-label="Saran pertanyaan">
            {SARAN_PERTANYAAN.map((saran) => (
              <button
                key={saran}
                type="button"
                onClick={() => setInput(saran)}
                disabled={sending}
                className="min-h-[44px] rounded-full border border-zinc-200 bg-zinc-50 px-3 text-left text-xs text-zinc-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60"
              >
                {saran}
              </button>
            ))}
          </div>
          {activeSessionId === null ? (
            <label className="mb-2 flex items-start gap-2 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
              <input
                type="checkbox"
                checked={newConsent}
                onChange={(e) => setNewConsent(e.target.checked)}
                disabled={sending}
                className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-emerald-700"
              />
              <span>
                Izinkan isi chat ini digunakan untuk ditindaklanjuti sales
                (opsional). Tanpa izin, chat tetap berfungsi tetapi tidak
                ditampilkan ke sales.
              </span>
            </label>
          ) : null}

          <div className="flex items-end gap-2">
            <label htmlFor="chat-message" className="sr-only">
              Tulis pertanyaan
            </label>
            <textarea
              id="chat-message"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              rows={2}
              maxLength={1000}
              required
              disabled={sending}
              placeholder="Tulis pertanyaan tentang mobil listrik VinFast…"
              className="min-h-[44px] flex-1 resize-y rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <button
              type="submit"
              disabled={sending || input.trim() === ""}
              className="vf-btn vf-btn-primary shrink-0 disabled:cursor-not-allowed"
            >
              {sending ? "Mengirim…" : "Kirim"}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">
            Maksimal 20 pesan per jam. {AI_DISCLAIMER}
          </p>
        </form>
      </div>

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
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900"
          >
            <h2
              id="sales-dialog-title"
              className="text-lg font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Minta dihubungi sales
            </h2>
            <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Pilih dealer yang ingin Anda hubungi. Sales dari dealer tersebut
              akan menerima permintaan dan data sesi chat ini.
            </p>

            <form onSubmit={submitSalesRequest} className="mt-4 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="sales-dealer"
                  className="mb-1 block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Dealer <span className="text-red-600">*</span>
                </label>
                {dealers.length === 0 ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
                    Belum ada dealer aktif yang tersedia.
                  </p>
                ) : (
                  <select
                    id="sales-dealer"
                    value={salesDealerId}
                    onChange={(e) => setSalesDealerId(e.target.value)}
                    required
                    disabled={salesSubmitting}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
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

              <label className="flex items-start gap-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={salesConsent}
                  onChange={(e) => setSalesConsent(e.target.checked)}
                  disabled={salesSubmitting}
                  className="mt-1 h-4 w-4 rounded border-zinc-300 accent-emerald-700"
                />
                <span>
                  Saya setuju dihubungi sales dan data sesi chat ini boleh
                  digunakan untuk menindaklanjuti permintaan saya.{" "}
                  <span className="text-red-600">*</span>
                </span>
              </label>

              {salesError ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
                >
                  {salesError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeSalesDialog}
                  disabled={salesSubmitting}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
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
