import {
  KATEGORI_KERAGUAN,
  TINGKAT_MINAT,
  type KategoriKeraguan,
  type TingkatMinat,
} from "@/lib/prospects/rules";

/** Helper murni dashboard admin (PRD 10). */

export const PERIODE_OPTIONS = [7, 30, 90] as const;
export type PeriodeHari = (typeof PERIODE_OPTIONS)[number];

export function parsePeriode(value: string | null | undefined): PeriodeHari {
  const n = Number(value);
  return (PERIODE_OPTIONS as readonly number[]).includes(n) ? (n as PeriodeHari) : 30;
}

export function periodeSinceIso(days: PeriodeHari, now: Date = new Date()): string {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

export type FunnelResult = {
  pengunjungUnik: number;
  rekomendasiSelesai: number;
  bookingDibuat: number;
  /** booking_created ÷ pengunjung unik × 100, dibulatkan 1 desimal; null bila 0 pengunjung. */
  konversiPersen: number | null;
};

export function hitungFunnel(params: {
  pageViewAnonIds: Array<string | null | undefined>;
  rekomendasiSelesai: number;
  bookingDibuat: number;
}): FunnelResult {
  const unik = new Set(
    params.pageViewAnonIds.filter(
      (id): id is string => typeof id === "string" && id.trim().length > 0,
    ),
  );
  const pengunjungUnik = unik.size;
  const konversiPersen =
    pengunjungUnik > 0
      ? Math.round((params.bookingDibuat / pengunjungUnik) * 1000) / 10
      : null;
  return {
    pengunjungUnik,
    rekomendasiSelesai: params.rekomendasiSelesai,
    bookingDibuat: params.bookingDibuat,
    konversiPersen,
  };
}

export type ConcernUntukDistribusi = {
  kategori_utama: string;
  kategori_lain: string[] | null;
  tingkat_minat: string;
};

export type DistribusiKategoriItem = {
  utama: number;
  lain: number;
  total: number;
  perTingkat: Record<TingkatMinat, number>;
};

export type DistribusiKategori = Record<KategoriKeraguan, DistribusiKategoriItem>;

function kategoriValid(value: string): value is KategoriKeraguan {
  return (KATEGORI_KERAGUAN as readonly string[]).includes(value);
}

function tingkatValid(value: string): value is TingkatMinat {
  return (TINGKAT_MINAT as readonly string[]).includes(value);
}

/**
 * Distribusi kategori keraguan dari concerns: hitungan per kategori (utama &
 * kategori lain) dan stacked per tingkat minat. Satu concerns dihitung sekali
 * per kategori yang disebut (kategori utama + kategori lain unik selain utama).
 */
export function hitungDistribusiKategori(
  concerns: ConcernUntukDistribusi[],
): DistribusiKategori {
  const hasil = {} as DistribusiKategori;
  for (const k of KATEGORI_KERAGUAN) {
    hasil[k] = {
      utama: 0,
      lain: 0,
      total: 0,
      perTingkat: { tinggi: 0, sedang: 0, rendah: 0 },
    };
  }

  for (const c of concerns) {
    const tingkat = tingkatValid(c.tingkat_minat) ? c.tingkat_minat : null;
    const utama = kategoriValid(c.kategori_utama) ? c.kategori_utama : null;
    const lainSet = new Set(
      (c.kategori_lain ?? []).filter(
        (k): k is KategoriKeraguan => kategoriValid(k) && k !== utama,
      ),
    );

    if (utama) {
      hasil[utama].utama += 1;
      hasil[utama].total += 1;
      if (tingkat) hasil[utama].perTingkat[tingkat] += 1;
    }
    for (const k of lainSet) {
      hasil[k].lain += 1;
      hasil[k].total += 1;
      if (tingkat) hasil[k].perTingkat[tingkat] += 1;
    }
  }

  return hasil;
}

export type ModelTerpopuler = { modelId: string; jumlah: number };

/** Hitung frekuensi id model lalu urutkan jumlah desc → id asc, ambil maks limit. */
export function urutkanModelTerpopuler(ids: string[], limit = 5): ModelTerpopuler[] {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts.entries()]
    .map(([modelId, jumlah]) => ({ modelId, jumlah }))
    .sort((a, b) => {
      if (b.jumlah !== a.jumlah) return b.jumlah - a.jumlah;
      return a.modelId < b.modelId ? -1 : a.modelId > b.modelId ? 1 : 0;
    })
    .slice(0, limit);
}

export type ChatAssistantRow = {
  id: string;
  session_id: string;
  isi: string;
  kategori_jawaban: string | null;
  created_at: string;
};

export type ChatUserRow = {
  id: string;
  session_id: string;
  isi: string;
  created_at: string;
};

export type PertanyaanTidakTahu = {
  id: string;
  session_id: string;
  pertanyaan: string;
  jawaban: string;
  kategori_jawaban: string;
  created_at: string;
};

/**
 * Pasangkan jawaban asisten `tidak_tahu`/`ditolak` dengan pertanyaan pengguna
 * terakhir sebelum jawaban itu pada sesi yang sama.
 */
export function pasangkanPertanyaanChat(
  assistants: ChatAssistantRow[],
  userMessages: ChatUserRow[],
): PertanyaanTidakTahu[] {
  const usersBySession = new Map<string, ChatUserRow[]>();
  for (const u of userMessages) {
    const list = usersBySession.get(u.session_id) ?? [];
    list.push(u);
    usersBySession.set(u.session_id, list);
  }
  for (const list of usersBySession.values()) {
    list.sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
  }

  const hasil: PertanyaanTidakTahu[] = [];
  for (const a of assistants) {
    const waktuA = new Date(a.created_at).getTime();
    const kandidat = (usersBySession.get(a.session_id) ?? []).filter(
      (u) => new Date(u.created_at).getTime() <= waktuA,
    );
    const pertanyaan =
      kandidat.length > 0 ? kandidat[kandidat.length - 1].isi : "(pertanyaan tidak ditemukan)";
    hasil.push({
      id: a.id,
      session_id: a.session_id,
      pertanyaan,
      jawaban: a.isi,
      kategori_jawaban: a.kategori_jawaban ?? "tidak_tahu",
      created_at: a.created_at,
    });
  }
  return hasil.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}
