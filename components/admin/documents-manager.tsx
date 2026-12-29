"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { todayWib } from "@/lib/booking/time";
import { formatTanggalPanjang, formatTanggalWaktu } from "@/lib/utils/format";

export type AdminDocumentRow = {
  id: string;
  judul: string;
  url_sumber: string;
  kategori: string;
  tanggal_ambil: string;
  isi_markdown: string;
  aktif: boolean;
  updated_at: string;
};

type FormState = {
  judul: string;
  url_sumber: string;
  kategori: string;
  tanggal_ambil: string;
  isi_markdown: string;
  aktif: boolean;
};

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

function toForm(doc: AdminDocumentRow | null): FormState {
  if (!doc) {
    return {
      judul: "",
      url_sumber: "",
      kategori: "",
      tanggal_ambil: todayWib(),
      isi_markdown: "",
      aktif: true,
    };
  }
  return {
    judul: doc.judul,
    url_sumber: doc.url_sumber,
    kategori: doc.kategori,
    tanggal_ambil: doc.tanggal_ambil,
    isi_markdown: doc.isi_markdown,
    aktif: doc.aktif,
  };
}

export function DocumentsManager({ documents }: { documents: AdminDocumentRow[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDocumentRow | null>(null);
  const [form, setForm] = useState<FormState>(() => toForm(null));
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function bukaTambah() {
    setEditing(null);
    setForm(toForm(null));
    setError(null);
    setSuccess(null);
    setFormOpen(true);
  }

  function bukaUbah(doc: AdminDocumentRow) {
    setEditing(doc);
    setForm(toForm(doc));
    setError(null);
    setSuccess(null);
    setFormOpen(true);
  }

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!form.isi_markdown.trim()) {
      setError("Isi Markdown dokumen wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/admin/documents/${editing.id}` : "/api/admin/documents",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            judul: form.judul,
            url_sumber: form.url_sumber,
            kategori: form.kategori,
            tanggal_ambil: form.tanggal_ambil,
            isi_markdown: form.isi_markdown,
            aktif: form.aktif,
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        chunks?: number;
        document?: unknown;
      };
      if (!res.ok) {
        if (data.document) router.refresh();
        throw new Error(data.error ?? "Gagal menyimpan dokumen.");
      }
      setSuccess(
        `Dokumen berhasil disimpan & diindeks ulang (${data.chunks ?? 0} chunk aktif untuk chatbot).`,
      );
      setFormOpen(false);
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan dokumen.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAktif(doc: AdminDocumentRow) {
    setError(null);
    setSuccess(null);
    setBusyId(doc.id);
    try {
      const res = await fetch(`/api/admin/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: !doc.aktif }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; chunks?: number };
      if (!res.ok) throw new Error(data.error ?? "Gagal mengubah status dokumen.");
      setSuccess(
        doc.aktif
          ? `Dokumen "${doc.judul}" dinonaktifkan & diindeks ulang (${data.chunks ?? 0} chunk tersimpan; tidak dirujuk chatbot saat nonaktif).`
          : `Dokumen "${doc.judul}" diaktifkan kembali & diindeks ulang (${data.chunks ?? 0} chunk).`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status dokumen.");
    } finally {
      setBusyId(null);
    }
  }

  async function hapus(doc: AdminDocumentRow) {
    if (!window.confirm(`Hapus dokumen "${doc.judul}" beserta seluruh chunk-nya?`)) return;
    setError(null);
    setSuccess(null);
    setBusyId(doc.id);
    try {
      const res = await fetch(`/api/admin/documents/${doc.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menghapus dokumen.");
      setSuccess(`Dokumen "${doc.judul}" beserta chunk-nya berhasil dihapus.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus dokumen.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {documents.length} dokumen ({documents.filter((d) => d.aktif).length} aktif). Menyimpan
          dokumen otomatis memecah chunk per heading (maks ±500 kata) dan mengindeks ulang untuk
          chatbot RAG leksikal.
        </p>
        <button
          type="button"
          onClick={bukaTambah}
          className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          + Tambah dokumen
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
      {success ? (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
        >
          {success}
        </p>
      ) : null}

      {formOpen ? (
        <form
          onSubmit={simpan}
          className="rounded-2xl border border-emerald-300 bg-white p-5 dark:border-emerald-800 dark:bg-zinc-900"
        >
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {editing ? `Ubah dokumen: ${editing.judul}` : "Tambah dokumen baru"}
          </h2>
          <p className="mt-1 text-xs leading-5 text-zinc-500">
            Gunakan hanya sumber resmi vinfastauto.id atau brosur resmi yang ditautkan. Jangan
            mengarang harga, promo, atau garansi. Tombol simpan akan memicu chunk + indeks ulang.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Judul dokumen *
              </span>
              <input
                required
                value={form.judul}
                onChange={(e) => set("judul", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Kategori *
              </span>
              <input
                required
                value={form.kategori}
                onChange={(e) => set("kategori", e.target.value)}
                className={inputClass}
                placeholder="harga / charging / garansi / model"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Tanggal ambil data *
              </span>
              <input
                required
                type="date"
                value={form.tanggal_ambil}
                onChange={(e) => set("tanggal_ambil", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                URL sumber resmi *
              </span>
              <input
                required
                type="url"
                value={form.url_sumber}
                onChange={(e) => set("url_sumber", e.target.value)}
                className={inputClass}
                placeholder="https://vinfastauto.id/..."
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Isi Markdown * <span className="font-normal">(# heading menjadi batas chunk)</span>
              </span>
              <textarea
                required
                rows={14}
                value={form.isi_markdown}
                onChange={(e) => set("isi_markdown", e.target.value)}
                className={`${inputClass} font-mono text-xs leading-5`}
                placeholder={"# Judul Bagian\nIsi paragraf...\n\n## Sub-bagian\nIsi..."}
              />
            </label>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={form.aktif}
              onChange={(e) => set("aktif", e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-emerald-700"
            />
            Dokumen aktif (dirujuk chatbot; nonaktif tetap tersimpan)
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Menyimpan & mengindeks…" : "Simpan & indeks"}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              disabled={saving}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Batal
            </button>
          </div>
        </form>
      ) : null}

      <ul className="space-y-3">
        {documents.map((doc) => (
          <li
            key={doc.id}
            className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {doc.judul}
                  </h2>
                  <span
                    className={
                      doc.aktif
                        ? "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : "rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    }
                  >
                    {doc.aktif ? "Aktif" : "Nonaktif"}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {doc.kategori}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  Diambil {formatTanggalPanjang(doc.tanggal_ambil)} · diperbarui{" "}
                  {formatTanggalWaktu(doc.updated_at)} ·{" "}
                  <a
                    href={doc.url_sumber}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2"
                  >
                    sumber
                  </a>
                </p>
                <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-zinc-600 dark:text-zinc-400">
                  {doc.isi_markdown.slice(0, 400)}
                  {doc.isi_markdown.length > 400 ? "…" : ""}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => bukaUbah(doc)}
                  className="rounded-lg border border-emerald-600 px-3 py-1.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
                >
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => toggleAktif(doc)}
                  disabled={busyId === doc.id}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {busyId === doc.id ? "Memproses…" : doc.aktif ? "Nonaktifkan" : "Aktifkan"}
                </button>
                <button
                  type="button"
                  onClick={() => hapus(doc)}
                  disabled={busyId === doc.id}
                  className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                >
                  Hapus
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
