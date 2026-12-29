import "dotenv/config";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { reindexDocument } from "../lib/rag/reindex";
import { createAdminClient } from "../lib/supabase/admin";

/**
 * Impor / perbarui dokumen RAG dari `data/documents/*.md` ke tabel `documents`
 * lalu chunk + indeks ulang dokumen tersebut. Tidak menyentuh data lain
 * (model, dealer, akun, booking) sehingga aman dijalankan kapan pun tanpa
 * menjalankan seed penuh.
 *
 * Jalankan: npm run import:documents
 */

const ROOT = path.resolve(__dirname, "..");
const DOCS_DIR = path.join(ROOT, "data", "documents");

function parseFrontMatter(raw: string, fileName: string): {
  meta: Record<string, string>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    throw new Error(`Front matter tidak ditemukan di data/documents/${fileName}`);
  }
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    meta[key] = value;
  }
  return { meta, body: match[2].trim() };
}

async function main() {
  const supabase = createAdminClient();
  const files = (await readdir(DOCS_DIR).catch(() => [] as string[]))
    .filter((f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md")
    .sort();

  if (files.length === 0) {
    throw new Error("Tidak ada file .md di data/documents/. Tambahkan dokumen resmi dulu.");
  }

  let totalChunks = 0;
  let inserted = 0;
  let updated = 0;

  for (const file of files) {
    const raw = await readFile(path.join(DOCS_DIR, file), "utf8");
    const { meta, body } = parseFrontMatter(raw, file);
    for (const key of ["judul", "url_sumber", "kategori", "tanggal_ambil"]) {
      if (!meta[key]) {
        throw new Error(`Front matter '${key}' kosong di data/documents/${file}`);
      }
    }

    const payload = {
      judul: meta.judul,
      url_sumber: meta.url_sumber,
      kategori: meta.kategori,
      tanggal_ambil: meta.tanggal_ambil,
      isi_markdown: body,
      aktif: true,
    };

    const { data: existing, error: findError } = await supabase
      .from("documents")
      .select("id")
      .eq("judul", meta.judul)
      .limit(1);
    if (findError) throw new Error(`Gagal mencari dokumen ${file}: ${findError.message}`);

    let documentId: string;
    if (existing && existing.length > 0) {
      documentId = existing[0].id as string;
      const { error } = await supabase
        .from("documents")
        .update(payload)
        .eq("id", documentId);
      if (error) throw new Error(`Update dokumen ${file} gagal: ${error.message}`);
      updated += 1;
    } else {
      const { data: newDoc, error } = await supabase
        .from("documents")
        .insert(payload)
        .select("id")
        .single();
      if (error || !newDoc) {
        throw new Error(`Insert dokumen ${file} gagal: ${error?.message ?? "unknown"}`);
      }
      documentId = newDoc.id as string;
      inserted += 1;
    }

    const result = await reindexDocument(supabase, {
      id: documentId,
      judul: meta.judul,
      isi_markdown: body,
    });
    totalChunks += result.chunks;
    console.log(`- ${meta.judul}: ${result.chunks} chunk`);
  }

  console.log(
    `Selesai: ${files.length} dokumen (${inserted} baru, ${updated} diperbarui), ${totalChunks} chunk diindeks.`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
