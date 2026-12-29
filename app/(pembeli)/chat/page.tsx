import type { Metadata } from "next";
import {
  ChatClient,
  type ChatMessageItem,
  type ChatSessionSummary,
  type DealerOption,
} from "@/components/chat/chat-client";
import { requireRole } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Chatbot — VinFast Cocok" };

type RawMessage = {
  id: string;
  role: "user" | "assistant";
  isi: string;
  sumber: unknown;
  kategori_jawaban: string | null;
  latency_ms: number | null;
  created_at: string;
};

function normalizeMessages(rows: RawMessage[] | null | undefined): ChatMessageItem[] {
  return (rows ?? []).map((m) => ({
    id: m.id,
    role: m.role,
    isi: m.isi,
    sumber: Array.isArray(m.sumber) ? (m.sumber as ChatMessageItem["sumber"]) : [],
    kategori_jawaban: m.kategori_jawaban,
    latency_ms: m.latency_ms,
    created_at: m.created_at,
  }));
}

export default async function ChatPage() {
  await requireRole(["pembeli"]);
  const supabase = await createClient();

  const [sessionsResult, dealersResult, docsResult] = await Promise.all([
    supabase
      .from("chat_sessions")
      .select("id, judul, consent_followup, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(30),
    supabase.from("dealers").select("id, nama, kota").eq("aktif", true).order("nama"),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("aktif", true),
  ]);

  const sessions = (sessionsResult.data ?? []) as ChatSessionSummary[];
  const dealers = (dealersResult.data ?? []) as DealerOption[];
  const hasDocuments = (docsResult.count ?? 0) > 0;

  const initialSessionId = sessions[0]?.id ?? null;
  let initialMessages: ChatMessageItem[] = [];

  if (initialSessionId) {
    const { data } = await supabase
      .from("chat_messages")
      .select("id, role, isi, sumber, kategori_jawaban, latency_ms, created_at")
      .eq("session_id", initialSessionId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    initialMessages = normalizeMessages(data as RawMessage[] | null);
  }

  return (
    <section className="mx-auto max-w-6xl">
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
        Halaman calon pembeli
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-3xl">
        Chatbot VinFast
      </h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Tanyakan harga, jarak tempuh, charging, atau garansi. Jawaban hanya
        disusun dari potongan dokumen resmi yang tersedia dan selalu
        mencantumkan sumber. Bila tidak ada dasar di dokumen, chatbot akan
        mengaku tidak tahu dan menawarkan sales atau booking test drive.
      </p>

      {!hasDocuments ? (
        <p
          role="status"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300"
        >
          Dokumen resmi untuk RAG belum tersedia di database (placeholder di{" "}
          <code className="rounded bg-amber-100 px-1 dark:bg-amber-900">data/documents/</code>
          ). Chatbot akan menjawab &ldquo;belum menemukan informasi&rdquo; sampai
          dokumen resmi ditambahkan dan diindeks.
        </p>
      ) : null}

      <div className="mt-5">
        <ChatClient
          initialSessions={sessions}
          initialSessionId={initialSessionId}
          initialMessages={initialMessages}
          dealers={dealers}
        />
      </div>
    </section>
  );
}
