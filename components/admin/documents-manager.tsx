"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ADMIN_ALERT_ERROR,
  ADMIN_ALERT_SUCCESS,
  ADMIN_BTN_DANGER,
  ADMIN_BTN_EDIT,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_ROW,
  AdminBadge,
  AdminPanel,
  AdminStatCard,
  IkonArsip,
  IkonCek,
  IkonDokumen,
} from "@/components/admin/admin-ui";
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

  const jumlahAktif = documents.filter((d) => d.aktif).length;
  const jumlahNonaktif = documents.length - jumlahAktif;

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
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminStatCard
          label="Total dokumen"
          value={documents.length}
          hint="dokumen resmi terindeks"
          icon={<IkonDokumen />}
        />
        <AdminStatCard
          label="Dokumen aktif"
          value={jumlahAktif}
          hint="dirujuk chatbot RAG"
          icon={<IkonCek />}
        />
        <AdminStatCard
          label="Nonaktif"
          value={jumlahNonaktif}
          hint="tetap tersimpan, tidak dirujuk"
          icon={<IkonArsip />}
        />
      </div>

      {error ? (
        <p role="alert" className={ADMIN_ALERT_ERROR}>
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className={ADMIN_ALERT_SUCCESS}>
          {success}
        </p>
      ) : null}

      {formOpen ? (
        <AdminPanel
          title={editing ? `Ubah dokumen: ${editing.judul}` : "Tambah dokumen baru"}
          description="Gunakan hanya sumber resmi vinfastauto.id atau brosur resmi yang ditautkan. Jangan mengarang harga, promo, atau garansi. Tombol simpan akan memicu chunk + indeks ulang."
        >
          <form onSubmit={simpan} className="mt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Judul dokumen *
                </span>
                <input
                  required
                  value={form.judul}
                  onChange={(e) => set("judul", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">Kategori *</span>
                <input
                  required
                  value={form.kategori}
                  onChange={(e) => set("kategori", e.target.value)}
                  className={ADMIN_INPUT}
                  placeholder="harga / charging / garansi / model"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Tanggal ambil data *
                </span>
                <input
                  required
                  type="date"
                  value={form.tanggal_ambil}
                  onChange={(e) => set("tanggal_ambil", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  URL sumber resmi *
                </span>
                <input
                  required
                  type="url"
                  value={form.url_sumber}
                  onChange={(e) => set("url_sumber", e.target.value)}
                  className={ADMIN_INPUT}
                  placeholder="https://vinfastauto.id/..."
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-zinc-700">
                  Isi Markdown * <span className="font-normal">(# heading menjadi batas chunk)</span>
                </span>
                <textarea
                  required
                  rows={14}
                  value={form.isi_markdown}
                  onChange={(e) => set("isi_markdown", e.target.value)}
                  className={`${ADMIN_INPUT} font-mono text-xs leading-5`}
                  placeholder={"# Judul Bagian\nIsi paragraf...\n\n## Sub-bagian\nIsi..."}
                />
              </label>
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={form.aktif}
                onChange={(e) => set("aktif", e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-blue-700"
              />
              Dokumen aktif (dirujuk chatbot; nonaktif tetap tersimpan)
            </label>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="submit" disabled={saving} className={ADMIN_BTN_PRIMARY}>
                {saving ? "Menyimpan & mengindeks…" : "Simpan & indeks"}
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                disabled={saving}
                className={ADMIN_BTN_SECONDARY}
              >
                Batal
              </button>
            </div>
          </form>
        </AdminPanel>
      ) : null}

      <AdminPanel
        title="Daftar dokumen"
        description={`${documents.length} dokumen (${jumlahAktif} aktif). Menyimpan dokumen otomatis memecah chunk per heading (maks ±500 kata) dan mengindeks ulang untuk chatbot RAG leksikal.`}
        action={
          <button type="button" onClick={bukaTambah} className={ADMIN_BTN_PRIMARY}>
            + Tambah dokumen
          </button>
        }
      >
        <ul className="mt-4 space-y-2.5">
          {documents.map((doc) => (
            <li key={doc.id} className={ADMIN_ROW}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-zinc-900">{doc.judul}</h3>
                    <AdminBadge tone={doc.aktif ? "emerald" : "zinc"}>
                      {doc.aktif ? "Aktif" : "Nonaktif"}
                    </AdminBadge>
                    <AdminBadge tone="blue">{doc.kategori}</AdminBadge>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    Diambil {formatTanggalPanjang(doc.tanggal_ambil)} · diperbarui{" "}
                    {formatTanggalWaktu(doc.updated_at)} ·{" "}
                    <a
                      href={doc.url_sumber}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-blue-700 underline underline-offset-2"
                    >
                      sumber
                    </a>
                  </p>
                  <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-zinc-600">
                    {doc.isi_markdown.slice(0, 400)}
                    {doc.isi_markdown.length > 400 ? "…" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button type="button" onClick={() => bukaUbah(doc)} className={ADMIN_BTN_EDIT}>
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAktif(doc)}
                    disabled={busyId === doc.id}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    {busyId === doc.id ? "Memproses…" : doc.aktif ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                  <button
                    type="button"
                    onClick={() => hapus(doc)}
                    disabled={busyId === doc.id}
                    className={ADMIN_BTN_DANGER}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </AdminPanel>
    </div>
  );
}
