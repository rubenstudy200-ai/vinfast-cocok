"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { todayWib } from "@/lib/booking/time";
import { formatRupiah, formatTanggalPanjang } from "@/lib/utils/format";

export type AdminModelRow = {
  id: string;
  slug: string;
  nama: string;
  varian: string | null;
  harga_otr: number;
  harga_tanpa_baterai: number | null;
  kursi: number | null;
  jarak_tempuh_km: number;
  standar_jarak: string;
  baterai_kwh: number | string;
  daya_ac_kw: number | string | null;
  daya_dc_kw: number | string | null;
  waktu_charging_dc_menit: number | null;
  rentang_charging_dc: string | null;
  catatan_jarak: string | null;
  catatan_charging: string | null;
  konsumsi_kwh_per_100km: number | string | null;
  gambar_url: string;
  deskripsi: string;
  sumber_url: string;
  diambil_pada: string;
  aktif: boolean;
};

type FormState = {
  slug: string;
  nama: string;
  varian: string;
  harga_otr: string;
  harga_tanpa_baterai: string;
  kursi: string;
  jarak_tempuh_km: string;
  baterai_kwh: string;
  daya_ac_kw: string;
  daya_dc_kw: string;
  waktu_charging_dc_menit: string;
  rentang_charging_dc: string;
  catatan_jarak: string;
  catatan_charging: string;
  konsumsi_kwh_per_100km: string;
  gambar_url: string;
  deskripsi: string;
  sumber_url: string;
  diambil_pada: string;
  aktif: boolean;
};

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

function str(v: string | number | null | undefined): string {
  return v === null || v === undefined ? "" : String(v);
}

function toForm(model: AdminModelRow | null): FormState {
  if (!model) {
    return {
      slug: "",
      nama: "",
      varian: "",
      harga_otr: "",
      harga_tanpa_baterai: "",
      kursi: "",
      jarak_tempuh_km: "",
      baterai_kwh: "",
      daya_ac_kw: "",
      daya_dc_kw: "",
      waktu_charging_dc_menit: "",
      rentang_charging_dc: "",
      catatan_jarak: "",
      catatan_charging: "",
      konsumsi_kwh_per_100km: "",
      gambar_url: "",
      deskripsi: "",
      sumber_url: "",
      diambil_pada: todayWib(),
      aktif: true,
    };
  }
  return {
    slug: model.slug,
    nama: model.nama,
    varian: str(model.varian),
    harga_otr: str(model.harga_otr),
    harga_tanpa_baterai: str(model.harga_tanpa_baterai),
    kursi: str(model.kursi),
    jarak_tempuh_km: str(model.jarak_tempuh_km),
    baterai_kwh: str(model.baterai_kwh),
    daya_ac_kw: str(model.daya_ac_kw),
    daya_dc_kw: str(model.daya_dc_kw),
    waktu_charging_dc_menit: str(model.waktu_charging_dc_menit),
    rentang_charging_dc: str(model.rentang_charging_dc),
    catatan_jarak: str(model.catatan_jarak),
    catatan_charging: str(model.catatan_charging),
    konsumsi_kwh_per_100km: str(model.konsumsi_kwh_per_100km),
    gambar_url: model.gambar_url,
    deskripsi: model.deskripsi,
    sumber_url: model.sumber_url,
    diambil_pada: model.diambil_pada,
    aktif: model.aktif,
  };
}

function numAtauNull(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return Number(trimmed);
}

function Field({
  label,
  children,
  hint,
  className,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-zinc-500">{hint}</span> : null}
    </label>
  );
}

export function ModelsManager({ models }: { models: AdminModelRow[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminModelRow | null>(null);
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

  function bukaUbah(model: AdminModelRow) {
    setEditing(model);
    setForm(toForm(model));
    setError(null);
    setSuccess(null);
    setFormOpen(true);
  }

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const hargaOtr = Number(form.harga_otr);
    const jarak = Number(form.jarak_tempuh_km);
    const baterai = Number(form.baterai_kwh);
    if (!Number.isInteger(hargaOtr) || hargaOtr <= 0) {
      setError("Harga OTR wajib bilangan bulat rupiah lebih dari 0.");
      return;
    }
    if (!Number.isInteger(jarak) || jarak <= 0) {
      setError("Jarak tempuh wajib bilangan bulat km lebih dari 0.");
      return;
    }
    if (!Number.isFinite(baterai) || baterai <= 0) {
      setError("Kapasitas baterai wajib angka lebih dari 0.");
      return;
    }

    const optionalNumbers: Array<[string, string]> = [
      ["harga tanpa baterai", form.harga_tanpa_baterai],
      ["jumlah kursi", form.kursi],
      ["daya AC", form.daya_ac_kw],
      ["daya DC", form.daya_dc_kw],
      ["waktu charging DC", form.waktu_charging_dc_menit],
      ["konsumsi kWh/100 km", form.konsumsi_kwh_per_100km],
    ];
    for (const [label, raw] of optionalNumbers) {
      const n = numAtauNull(raw);
      if (n !== null && (!Number.isFinite(n) || n <= 0)) {
        setError(`${label} harus angka lebih dari 0 atau dikosongkan.`);
        return;
      }
    }

    const payload = {
      slug: form.slug,
      nama: form.nama,
      varian: form.varian.trim() ? form.varian : null,
      harga_otr: hargaOtr,
      harga_tanpa_baterai: numAtauNull(form.harga_tanpa_baterai),
      kursi: numAtauNull(form.kursi),
      jarak_tempuh_km: jarak,
      baterai_kwh: baterai,
      daya_ac_kw: numAtauNull(form.daya_ac_kw),
      daya_dc_kw: numAtauNull(form.daya_dc_kw),
      waktu_charging_dc_menit: numAtauNull(form.waktu_charging_dc_menit),
      rentang_charging_dc: form.rentang_charging_dc.trim() ? form.rentang_charging_dc : null,
      catatan_jarak: form.catatan_jarak.trim() ? form.catatan_jarak : null,
      catatan_charging: form.catatan_charging.trim() ? form.catatan_charging : null,
      konsumsi_kwh_per_100km: numAtauNull(form.konsumsi_kwh_per_100km),
      gambar_url: form.gambar_url,
      deskripsi: form.deskripsi,
      sumber_url: form.sumber_url,
      diambil_pada: form.diambil_pada,
      aktif: form.aktif,
    };

    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/admin/models/${editing.id}` : "/api/admin/models",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal menyimpan model.");
      setSuccess(editing ? "Model berhasil diperbarui." : "Model berhasil ditambahkan.");
      setFormOpen(false);
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan model.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAktif(model: AdminModelRow) {
    setError(null);
    setSuccess(null);
    setBusyId(model.id);
    try {
      const res = await fetch(`/api/admin/models/${model.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: !model.aktif }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal mengubah status model.");
      setSuccess(model.aktif ? `Model ${model.nama} dinonaktifkan (soft delete).` : `Model ${model.nama} diaktifkan kembali.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status model.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {models.length} model terdaftar ({models.filter((m) => m.aktif).length} aktif). Harga OTR
          indikatif Jakarta; perubahan tidak menghapus data (soft delete via status aktif).
        </p>
        <button
          type="button"
          onClick={bukaTambah}
          className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
        >
          + Tambah model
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
            {editing ? `Ubah model: ${editing.nama}` : "Tambah model baru"}
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Slug *" hint="huruf kecil, angka, tanda hubung">
              <input
                required
                value={form.slug}
                onChange={(e) => set("slug", e.target.value)}
                className={inputClass}
                placeholder="vf-8"
              />
            </Field>
            <Field label="Nama model *">
              <input
                required
                value={form.nama}
                onChange={(e) => set("nama", e.target.value)}
                className={inputClass}
                placeholder="VinFast VF 8"
              />
            </Field>
            <Field label="Varian">
              <input
                value={form.varian}
                onChange={(e) => set("varian", e.target.value)}
                className={inputClass}
                placeholder="Eco / Plus (opsional)"
              />
            </Field>
            <Field label="Harga OTR (Rp) *">
              <input
                required
                type="number"
                min={1}
                step={1}
                value={form.harga_otr}
                onChange={(e) => set("harga_otr", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Harga tanpa baterai (Rp)">
              <input
                type="number"
                min={1}
                step={1}
                value={form.harga_tanpa_baterai}
                onChange={(e) => set("harga_tanpa_baterai", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Jumlah kursi">
              <input
                type="number"
                min={1}
                step={1}
                value={form.kursi}
                onChange={(e) => set("kursi", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Jarak tempuh NEDC (km) *">
              <input
                required
                type="number"
                min={1}
                step={1}
                value={form.jarak_tempuh_km}
                onChange={(e) => set("jarak_tempuh_km", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Baterai (kWh) *">
              <input
                required
                type="number"
                min={0.01}
                step="0.01"
                value={form.baterai_kwh}
                onChange={(e) => set("baterai_kwh", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Daya AC (kW)">
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={form.daya_ac_kw}
                onChange={(e) => set("daya_ac_kw", e.target.value)}
                className={inputClass}
                placeholder="Kosongkan bila belum tersedia"
              />
            </Field>
            <Field label="Daya DC (kW)">
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={form.daya_dc_kw}
                onChange={(e) => set("daya_dc_kw", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Waktu charging DC (menit)">
              <input
                type="number"
                min={1}
                step={1}
                value={form.waktu_charging_dc_menit}
                onChange={(e) => set("waktu_charging_dc_menit", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Rentang charging DC">
              <input
                value={form.rentang_charging_dc}
                onChange={(e) => set("rentang_charging_dc", e.target.value)}
                className={inputClass}
                placeholder="10%-70%"
              />
            </Field>
            <Field label="Konsumsi (kWh/100 km)">
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={form.konsumsi_kwh_per_100km}
                onChange={(e) => set("konsumsi_kwh_per_100km", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Tanggal ambil data *">
              <input
                required
                type="date"
                value={form.diambil_pada}
                onChange={(e) => set("diambil_pada", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="URL gambar *">
              <input
                required
                type="url"
                value={form.gambar_url}
                onChange={(e) => set("gambar_url", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="URL sumber resmi *" className="sm:col-span-2 lg:col-span-3">
              <input
                required
                type="url"
                value={form.sumber_url}
                onChange={(e) => set("sumber_url", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Deskripsi *" className="sm:col-span-2 lg:col-span-3">
              <textarea
                required
                rows={3}
                value={form.deskripsi}
                onChange={(e) => set("deskripsi", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Catatan jarak" className="sm:col-span-2 lg:col-span-3">
              <textarea
                rows={2}
                value={form.catatan_jarak}
                onChange={(e) => set("catatan_jarak", e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Catatan charging" className="sm:col-span-2 lg:col-span-3">
              <textarea
                rows={2}
                value={form.catatan_charging}
                onChange={(e) => set("catatan_charging", e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>

          <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={form.aktif}
              onChange={(e) => set("aktif", e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-emerald-700"
            />
            Model aktif (tampil di rekomendasi, booking, dan chatbot)
          </label>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Menyimpan…" : "Simpan model"}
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
        {models.map((m) => (
          <li
            key={m.id}
            className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {m.varian ? `${m.nama} ${m.varian}` : m.nama}
                  </h2>
                  <span
                    className={
                      m.aktif
                        ? "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : "rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    }
                  >
                    {m.aktif ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500">
                  slug: {m.slug} · diambil {formatTanggalPanjang(m.diambil_pada)}
                </p>
                <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                  {formatRupiah(Number(m.harga_otr))} · {m.jarak_tempuh_km} km{" "}
                  {m.standar_jarak} · {str(m.baterai_kwh)} kWh ·{" "}
                  {m.kursi !== null ? `${m.kursi} kursi` : "kursi belum tersedia"}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Daya AC: {m.daya_ac_kw !== null ? `${m.daya_ac_kw} kW` : "data belum tersedia"} ·
                  sumber:{" "}
                  <a
                    href={m.sumber_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2"
                  >
                    tautan resmi
                  </a>
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => bukaUbah(m)}
                  className="rounded-lg border border-emerald-600 px-3 py-1.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950"
                >
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => toggleAktif(m)}
                  disabled={busyId === m.id}
                  className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {busyId === m.id ? "Memproses…" : m.aktif ? "Nonaktifkan" : "Aktifkan"}
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
