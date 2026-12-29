import {
  FloatingChat,
} from "@/components/chat/floating-chat";
import type {
  ChatMessageItem,
  ChatSessionSummary,
  DealerOption,
} from "@/components/chat/chat-client";
import { createClient } from "@/lib/supabase/server";

type RawChatMessage = {
  id: string;
  role: "user" | "assistant";
  isi: string;
  sumber: unknown;
  kategori_jawaban: string | null;
  latency_ms: number | null;
  created_at: string;
};

function normalizeMessages(rows: RawChatMessage[] | null | undefined): ChatMessageItem[] {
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

/**
 * Server Component pemuat data chatbot mengambang untuk halaman pembeli.
 * Dipasang di layout pembeli (dan halaman "/") agar chatbot tersedia di semua
 * halaman tanpa mengubah logika API chat.
 */
export async function FloatingChatLoader({ initialOpen = false }: { initialOpen?: boolean }) {
  const supabase = await createClient();

  const [chatSessionsRes, dealersRes, docsRes] = await Promise.all([
    supabase
      .from("chat_sessions")
      .select("id, judul, consent_followup, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(30),
    supabase
      .from("dealers")
      .select("id, nama, kota")
      .eq("aktif", true)
      .order("nama"),
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .eq("aktif", true),
  ]);

  const sessions = (chatSessionsRes.data ?? []) as unknown as ChatSessionSummary[];
  const initialSessionId = sessions[0]?.id ?? null;

  let initialMessages: ChatMessageItem[] = [];
  if (initialSessionId) {
    const { data } = await supabase
      .from("chat_messages")
      .select("id, role, isi, sumber, kategori_jawaban, latency_ms, created_at")
      .eq("session_id", initialSessionId)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    initialMessages = normalizeMessages(data as RawChatMessage[] | null);
  }

  const chatDealers: DealerOption[] = (
    (dealersRes.data ?? []) as unknown as Array<{ id: string; nama: string; kota: string }>
  ).map((d) => ({ id: d.id, nama: d.nama, kota: d.kota }));

  if (chatSessionsRes.error) console.error("[chat] sesi:", chatSessionsRes.error.message);

  return (
    <FloatingChat
      initialSessions={sessions}
      initialSessionId={initialSessionId}
      initialMessages={initialMessages}
      dealers={chatDealers}
      hasDocuments={(docsRes.count ?? 0) > 0}
      initialOpen={initialOpen}
    />
  );
}
