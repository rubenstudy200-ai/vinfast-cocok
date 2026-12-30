"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  ADMIN_ALERT_ERROR,
  ADMIN_ALERT_SUCCESS,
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
  IkonMobil,
} from "@/components/admin/admin-ui";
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
      <span className="mb-1 block text-xs font-medium text-zinc-700">{label}</span>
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

  const jumlahAktif = models.filter((m) => m.aktif).length;
  const jumlahNonaktif = models.length - jumlahAktif;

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
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminStatCard
          label="Total model"
          value={models.length}
          hint="model terdaftar di katalog"
          icon={<IkonMobil />}
        />
        <AdminStatCard
          label="Model aktif"
          value={jumlahAktif}
          hint="tampil di rekomendasi & booking"
          icon={<IkonCek />}
        />
        <AdminStatCard
          label="Nonaktif"
          value={jumlahNonaktif}
          hint="tetap tersimpan (soft delete)"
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
          title={editing ? `Ubah model: ${editing.nama}` : "Tambah model baru"}
          description="Isi hanya dari sumber resmi. Field opsional yang dikosongkan disimpan sebagai null dan ditampilkan sebagai “data belum tersedia”."
        >
          <form onSubmit={simpan} className="mt-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Slug *" hint="huruf kecil, angka, tanda hubung">
                <input
                  required
                  value={form.slug}
                  onChange={(e) => set("slug", e.target.value)}
                  className={ADMIN_INPUT}
                  placeholder="vf-8"
                />
              </Field>
              <Field label="Nama model *">
                <input
                  required
                  value={form.nama}
                  onChange={(e) => set("nama", e.target.value)}
                  className={ADMIN_INPUT}
                  placeholder="VinFast VF 8"
                />
              </Field>
              <Field label="Varian">
                <input
                  value={form.varian}
                  onChange={(e) => set("varian", e.target.value)}
                  className={ADMIN_INPUT}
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
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Harga tanpa baterai (Rp)">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={form.harga_tanpa_baterai}
                  onChange={(e) => set("harga_tanpa_baterai", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Jumlah kursi">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={form.kursi}
                  onChange={(e) => set("kursi", e.target.value)}
                  className={ADMIN_INPUT}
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
                  className={ADMIN_INPUT}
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
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Daya AC (kW)">
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={form.daya_ac_kw}
                  onChange={(e) => set("daya_ac_kw", e.target.value)}
                  className={ADMIN_INPUT}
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
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Waktu charging DC (menit)">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={form.waktu_charging_dc_menit}
                  onChange={(e) => set("waktu_charging_dc_menit", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Rentang charging DC">
                <input
                  value={form.rentang_charging_dc}
                  onChange={(e) => set("rentang_charging_dc", e.target.value)}
                  className={ADMIN_INPUT}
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
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Tanggal ambil data *">
                <input
                  required
                  type="date"
                  value={form.diambil_pada}
                  onChange={(e) => set("diambil_pada", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="URL gambar *">
                <input
                  required
                  type="url"
                  value={form.gambar_url}
                  onChange={(e) => set("gambar_url", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="URL sumber resmi *" className="sm:col-span-2 lg:col-span-3">
                <input
                  required
                  type="url"
                  value={form.sumber_url}
                  onChange={(e) => set("sumber_url", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Deskripsi *" className="sm:col-span-2 lg:col-span-3">
                <textarea
                  required
                  rows={3}
                  value={form.deskripsi}
                  onChange={(e) => set("deskripsi", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Catatan jarak" className="sm:col-span-2 lg:col-span-3">
                <textarea
                  rows={2}
                  value={form.catatan_jarak}
                  onChange={(e) => set("catatan_jarak", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </Field>
              <Field label="Catatan charging" className="sm:col-span-2 lg:col-span-3">
                <textarea
                  rows={2}
                  value={form.catatan_charging}
                  onChange={(e) => set("catatan_charging", e.target.value)}
                  className={ADMIN_INPUT}
                />
              </Field>
            </div>

            <label className="mt-3 flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={form.aktif}
                onChange={(e) => set("aktif", e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-blue-700"
              />
              Model aktif (tampil di rekomendasi, booking, dan chatbot)
            </label>

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="submit" disabled={saving} className={ADMIN_BTN_PRIMARY}>
                {saving ? "Menyimpan…" : "Simpan model"}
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
        title="Daftar model"
        description={`${models.length} model terdaftar (${jumlahAktif} aktif). Harga OTR indikatif Jakarta; perubahan tidak menghapus data (soft delete via status aktif).`}
        action={
          <button type="button" onClick={bukaTambah} className={ADMIN_BTN_PRIMARY}>
            + Tambah model
          </button>
        }
      >
        <ul className="mt-4 space-y-2.5">
          {models.map((m) => (
            <li key={m.id} className={ADMIN_ROW}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-zinc-900">
                      {m.varian ? `${m.nama} ${m.varian}` : m.nama}
                    </h3>
                    <AdminBadge tone={m.aktif ? "emerald" : "zinc"}>
                      {m.aktif ? "Aktif" : "Nonaktif"}
                    </AdminBadge>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    slug: {m.slug} · diambil {formatTanggalPanjang(m.diambil_pada)} · harga dapat
                    berubah
                  </p>
                  <p className="mt-1 text-sm text-zinc-700">
                    <span className="font-semibold text-zinc-900">
                      {formatRupiah(Number(m.harga_otr))}
                    </span>{" "}
                    · {m.jarak_tempuh_km} km {m.standar_jarak} · {str(m.baterai_kwh)} kWh ·{" "}
                    {m.kursi !== null ? `${m.kursi} kursi` : "kursi belum tersedia"}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Daya AC: {m.daya_ac_kw !== null ? `${m.daya_ac_kw} kW` : "data belum tersedia"} ·
                    sumber:{" "}
                    <a
                      href={m.sumber_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-blue-700 underline underline-offset-2"
                    >
                      tautan resmi
                    </a>
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button type="button" onClick={() => bukaUbah(m)} className={ADMIN_BTN_EDIT}>
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAktif(m)}
                    disabled={busyId === m.id}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    {busyId === m.id ? "Memproses…" : m.aktif ? "Nonaktifkan" : "Aktifkan"}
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
