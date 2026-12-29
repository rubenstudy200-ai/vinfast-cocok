import { NextResponse } from "next/server";
import { authorizeAdminApi, parseJsonBody } from "@/lib/admin/api";
import { rapikanDokumenData } from "@/lib/admin/normalize";
import { documentCreateSchema } from "@/lib/admin/schemas";
import { reindexDocument } from "@/lib/rag/reindex";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalogCache } from "@/lib/data/catalog-tags";

export const dynamic = "force-dynamic";

const DOC_COLUMNS = "id, judul, url_sumber, kategori, tanggal_ambil, aktif, created_at, updated_at";

/** POST /api/admin/documents — tambah dokumen lalu langsung chunk + indeks ulang. */
export async function POST(request: Request) {
  const auth = await authorizeAdminApi();
  if (auth.error) return auth.error;

  const { body, error } = await parseJsonBody(request);
  if (error) return error;

  const parsed = documentCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input dokumen tidak valid." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const data = rapikanDokumenData(parsed.data);
  const { data: inserted, error: insertError } = await supabase
    .from("documents")
    .insert(data)
    .select(DOC_COLUMNS)
    .single();

  if (insertError || !inserted) {
    console.error("[admin-documents] gagal menambah dokumen:", insertError?.message);
    return NextResponse.json({ error: "Gagal menyimpan dokumen." }, { status: 500 });
  }

  try {
    const reindex = await reindexDocument(supabase, {
      id: String(inserted.id),
      judul: data.judul,
      isi_markdown: data.isi_markdown,
    });
    invalidateCatalogCache();
    return NextResponse.json(
      { ok: true, document: inserted, chunks: reindex.chunks },
      { status: 201 },
    );
  } catch (err) {
    console.error(
      "[admin-documents] gagal mengindeks dokumen baru:",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      {
        error:
          "Dokumen tersimpan, tetapi indeks chunk gagal dibuat. Buka kembali dokumen lalu simpan ulang untuk mengindeks.",
        document: inserted,
      },
      { status: 500 },
    );
  }
}
