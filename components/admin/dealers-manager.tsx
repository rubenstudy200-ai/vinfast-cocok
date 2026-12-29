"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatJamSlot } from "@/lib/utils/format";

export type AdminDealerRow = {
  id: string;
  nama: string;
  kota: string;
  alamat: string | null;
  telepon: string | null;
  jam_buka: string;
  jam_tutup: string;
  aktif: boolean;
  sumber: string;
};

type FormState = {
  nama: string;
  kota: string;
  alamat: string;
  telepon: string;
  jam_buka: string;
  jam_tutup: string;
  sumber: string;
  aktif: boolean;
};

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

function toForm(dealer: AdminDealerRow | null): FormState {
  if (!dealer) {
    return {
      nama: "",
      kota: "",
      alamat: "",
      telepon: "",
      jam_buka: "08:00",
      jam_tutup: "17:00",
      sumber: "dummy simulasi",
      aktif: true,
    };
  }
  return {
    nama: dealer.nama,
    kota: dealer.kota,
    alamat: dealer.alamat ?? "",
    telepon: dealer.telepon ?? "",
    jam_buka: formatJamSlot(dealer.jam_buka),
    jam_tutup: formatJamSlot(dealer.jam_tutup),
    sumber: dealer.sumber,
    aktif: dealer.aktif,
  };
}

export function DealersManager({ dealers }: { dealers: AdminDealerRow[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDealerRow | null>(null);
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

  function bukaUbah(dealer: AdminDealerRow) {
    setEditing(dealer);
    setForm(toForm(dealer));
    setError(null);
    setSuccess(null);
    setFormOpen(true);
  }

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!form.jam_buka || !form.jam_tutup || form.jam_tutup <= form.jam_buka) {
      setError("Jam tutup harus setelah jam buka.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/admin/dealers/${editing.id}` : "/api/admin/dealers",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: form.nama,
            kota: form.kota,
            alamat: form.alamat.trim() ? form.alamat : null,
            telepon: form.telepon.trim() ? form.telepon : null,
            jam_buka: form.jam_buka,
            jam_tutup: form.jam_tutup,
            sumber: form.sumber,
            aktif: form.aktif,
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan dealer.");
      setSuccess(editing ? "Dealer berhasil diperbarui." : "Dealer berhasil ditambahkan.");
      setFormOpen(false);
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan dealer.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAktif(dealer: AdminDealerRow) {
    setError(null);
    setSuccess(null);
    setBusyId(dealer.id);
    try {
      const res = await fetch(`/api/admin/dealers/${dealer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: !dealer.aktif }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal mengubah status dealer.");
      setSuccess(
        dealer.aktif
          ? `Dealer ${dealer.nama} dinonaktifkan (soft delete).`
          : `Dealer ${dealer.nama} diaktifkan kembali.`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status dealer.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {dealers.length} dealer terdaftar ({dealers.filter((d) => d.aktif).length} aktif). Dealer
          dummy berlabel simulasi; nonaktifkan alih-alih menghapus (soft delete).
        </p>
        <button
          type="button"
          onClick={bukaTambah}
          className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          + Tambah dealer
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
            {editing ? `Ubah dealer: ${editing.nama}` : "Tambah dealer baru"}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Nama dealer *
              </span>
              <input
                required
                value={form.nama}
                onChange={(e) => set("nama", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Kota *
              </span>
              <input
                required
                value={form.kota}
                onChange={(e) => set("kota", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Telepon
              </span>
              <input
                value={form.telepon}
                onChange={(e) => set("telepon", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Alamat
              </span>
              <input
                value={form.alamat}
                onChange={(e) => set("alamat", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Jam buka *
              </span>
              <input
                required
                type="time"
                value={form.jam_buka}
                onChange={(e) => set("jam_buka", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Jam tutup * <span className="font-normal">(harus setelah jam buka)</span>
              </span>
              <input
                required
                type="time"
                value={form.jam_tutup}
                onChange={(e) => set("jam_tutup", e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Sumber data / label
              </span>
              <input
                value={form.sumber}
                onChange={(e) => set("sumber", e.target.value)}
                className={inputClass}
                placeholder="dummy simulasi"
              />
              <span className="mt-1 block text-[11px] text-zinc-500">
                Gunakan label jelas, mis. &ldquo;dummy simulasi&rdquo; untuk data yang belum
                terverifikasi.
              </span>
            </label>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={form.aktif}
              onChange={(e) => set("aktif", e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-emerald-700"
            />
            Dealer aktif (dapat dipilih untuk booking &ldquo;Minta dihubungi sales&rdquo;)
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Menyimpan…" : "Simpan dealer"}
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
        {dealers.map((d) => (
          <li
            key={d.id}
            className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {d.nama}
                  </h2>
                  <span
                    className={
                      d.aktif
                        ? "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : "rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    }
                  >
                    {d.aktif ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                  {d.kota} · jam {formatJamSlot(d.jam_buka)}–{formatJamSlot(d.jam_tutup)} WIB
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {d.alamat ?? "Alamat belum tersedia"} · {d.telepon ?? "Telepon belum tersedia"} ·
                  sumber: {d.sumber}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => bukaUbah(d)}
                  className="rounded-lg border border-emerald-600 px-3 py-1.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
                >
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => toggleAktif(d)}
                  disabled={busyId === d.id}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {busyId === d.id ? "Memproses…" : d.aktif ? "Nonaktifkan" : "Aktifkan"}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
