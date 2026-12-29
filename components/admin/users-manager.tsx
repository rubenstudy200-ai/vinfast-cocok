"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { APP_ROLES, ROLE_LABEL, type AppRole } from "@/lib/auth/roles";

export type AdminUserRow = {
  id: string;
  nama: string;
  email: string;
  telepon: string | null;
  role: AppRole;
  dealer_id: string | null;
};

export type AdminDealerOption = {
  id: string;
  nama: string;
  kota: string;
  aktif: boolean;
};

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";

function UserRow({
  user,
  dealers,
}: {
  user: AdminUserRow;
  dealers: AdminDealerOption[];
}) {
  const router = useRouter();
  const [role, setRole] = useState<AppRole>(user.role);
  const [dealerId, setDealerId] = useState(user.dealer_id ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const berubah = role !== user.role || (role === "sales" ? dealerId !== (user.dealer_id ?? "") : false);

  async function simpan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (role === "sales" && !dealerId) {
      setError("Sales wajib memilih dealer.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          dealer_id: role === "sales" ? dealerId : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Gagal memperbarui peran pengguna.");
      setSuccess("Peran & dealer berhasil diperbarui.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui peran pengguna.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-zinc-900 dark:text-zinc-100">{user.nama}</p>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
            {user.email}
            {user.telepon ? ` · ${user.telepon}` : ""}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Saat ini: {ROLE_LABEL[user.role]}
            {user.role === "sales"
              ? ` · ${dealers.find((d) => d.id === user.dealer_id)?.nama ?? "dealer tidak ditemukan"}`
              : ""}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          {ROLE_LABEL[user.role]}
        </span>
      </div>

      <form onSubmit={simpan} className="mt-3 grid gap-2 border-t border-zinc-100 pt-3 sm:grid-cols-[160px_1fr_auto] sm:items-end dark:border-zinc-800">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Role
          </span>
          <select
            value={role}
            onChange={(e) => {
              const next = e.target.value as AppRole;
              setRole(next);
              if (next !== "sales") setDealerId("");
              setSuccess(null);
            }}
            disabled={saving}
            className={inputClass}
          >
            {APP_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Dealer {role === "sales" ? "*" : "(hanya untuk sales)"}
          </span>
          <select
            value={dealerId}
            onChange={(e) => {
              setDealerId(e.target.value);
              setSuccess(null);
            }}
            disabled={saving || role !== "sales"}
            className={inputClass}
          >
            <option value="">— Pilih dealer —</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nama} · {d.kota}
                {d.aktif ? "" : " (nonaktif)"}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          disabled={saving || !berubah}
          className="rounded-lg bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Menyimpan…" : "Simpan"}
        </button>
      </form>

      {error ? (
        <p
          role="alert"
          className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}
      {success ? (
        <p
          role="status"
          className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
        >
          {success}
        </p>
      ) : null}
    </li>
  );
}

export function UsersManager({
  users,
  dealers,
}: {
  users: AdminUserRow[];
  dealers: AdminDealerOption[];
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {users.length} pengguna terdaftar. Sales wajib terhubung ke dealer; role lain tidak memiliki
        dealer. Admin terakhir tidak dapat diturunkan.
      </p>
      <ul className="space-y-3">
        {users.map((u) => (
          <UserRow key={u.id} user={u} dealers={dealers} />
        ))}
      </ul>
    </div>
  );
}
