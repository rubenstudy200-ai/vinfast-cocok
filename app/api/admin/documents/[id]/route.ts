import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, parseJsonBody } from "@/lib/admin/api";
import { rapikanDokumenData } from "@/lib/admin/normalize";
import { documentCreateSchema, documentUpdateSchema } from "@/lib/admin/schemas";
import { reindexDocument } from "@/lib/rag/reindex";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalogCache } from "@/lib/data/catalog-tags";

export const dynamic = "force-dynamic";

const uuid = z.string().uuid();
const DOC_COLUMNS = "id, judul, url_sumber, kategori, tanggal_ambil, aktif, created_at, updated_at";

/** PATCH /api/admin/documents/[id] — ubah dokumen lalu chunk + indeks ulang. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeAdminApi();
  if (auth.error) return auth.error;

  const { id } = await params;
  if (!uuid.safeParse(id).success) {
    return NextResponse.json({ error: "ID dokumen tidak valid." }, { status: 400 });
  }

  const { body, error } = await parseJsonBody(request);
  if (error) return error;

  const parsed = documentUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Input dokumen tidak valid." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("documents")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("[admin-documents] gagal membaca dokumen:", readError.message);
    return NextResponse.json({ error: "Gagal memuat dokumen." }, { status: 500 });
  }
  if (!existing) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  }

  const merged = documentCreateSchema.safeParse({ ...existing, ...parsed.data });
  if (!merged.success) {
    return NextResponse.json(
      { error: merged.error.issues[0]?.message ?? "Data dokumen tidak valid." },
      { status: 400 },
    );
  }

  const data = rapikanDokumenData(merged.data);
  const { data: updated, error: updateError } = await supabase
    .from("documents")
    .update(data)
    .eq("id", id)
    .select(DOC_COLUMNS)
    .maybeSingle();

  if (updateError) {
    console.error("[admin-documents] gagal mengubah dokumen:", updateError.message);
    return NextResponse.json({ error: "Gagal memperbarui dokumen." }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  }

  try {
    const reindex = await reindexDocument(supabase, {
      id,
      judul: data.judul,
      isi_markdown: data.isi_markdown,
    });
    invalidateCatalogCache();
    return NextResponse.json({ ok: true, document: updated, chunks: reindex.chunks });
  } catch (err) {
    console.error(
      "[admin-documents] gagal mengindeks ulang dokumen:",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      {
        error:
          "Dokumen tersimpan, tetapi indeks chunk gagal dibuat. Coba simpan ulang dokumen.",
        document: updated,
      },
      { status: 500 },
    );
  }
}

/** DELETE /api/admin/documents/[id] — hapus dokumen (chunk ikut terhapus via cascade). */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await authorizeAdminApi();
  if (auth.error) return auth.error;

  const { id } = await params;
  if (!uuid.safeParse(id).success) {
    return NextResponse.json({ error: "ID dokumen tidak valid." }, { status: 400 });
  }

  const supabase = await createClient();
  // Hapus chunk lebih dulu (eksplisit) lalu dokumen.
  const { error: chunkError } = await supabase
    .from("document_chunks")
    .delete()
    .eq("document_id", id);
  if (chunkError) {
    console.error("[admin-documents] gagal menghapus chunk:", chunkError.message);
    return NextResponse.json({ error: "Gagal menghapus indeks dokumen." }, { status: 500 });
  }

  const { data, error: deleteError } = await supabase
    .from("documents")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (deleteError) {
    console.error("[admin-documents] gagal menghapus dokumen:", deleteError.message);
    return NextResponse.json({ error: "Gagal menghapus dokumen." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 });
  }

  invalidateCatalogCache();
  return NextResponse.json({ ok: true, id });
}
