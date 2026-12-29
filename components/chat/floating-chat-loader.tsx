import { FloatingChat } from "@/components/chat/floating-chat";
import type {
  ChatMessageItem,
  ChatSessionSummary,
  DealerOption,
} from "@/components/chat/chat-client";
import { getActiveDocumentCount, getCatalogDealers } from "@/lib/data/catalog";
import { createClient } from "@/lib/supabase/server";

/**
 * Server Component pemuat data chatbot mengambang untuk halaman pembeli.
 * Katalog dealer & jumlah dokumen memakai cache; daftar sesi diambil per
 * pengguna. Pesan sesi terakhir dimuat di client saat chatbot dibuka agar
 * halaman tidak menunggu query tambahan.
 */
export async function FloatingChatLoader({ initialOpen = false }: { initialOpen?: boolean }) {
  const supabase = await createClient();

  const [chatSessionsRes, dealers, docCount] = await Promise.all([
    supabase
      .from("chat_sessions")
      .select("id, judul, consent_followup, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(30),
    getCatalogDealers(),
    getActiveDocumentCount(),
  ]);

  const sessions = (chatSessionsRes.data ?? []) as unknown as ChatSessionSummary[];
  const initialSessionId = sessions[0]?.id ?? null;
  const initialMessages: ChatMessageItem[] = [];

  const chatDealers: DealerOption[] = dealers.map((d) => ({
    id: d.id,
    nama: d.nama,
    kota: d.kota,
  }));

  if (chatSessionsRes.error) console.error("[chat] sesi:", chatSessionsRes.error.message);

  return (
    <FloatingChat
      initialSessions={sessions}
      initialSessionId={initialSessionId}
      initialMessages={initialMessages}
      dealers={chatDealers}
      hasDocuments={docCount > 0}
      initialOpen={initialOpen}
    />
  );
}
