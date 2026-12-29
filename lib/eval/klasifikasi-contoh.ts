import type {
  ChatRingkasMessage,
  ProspekContext,
} from "@/lib/ai/classification-core";
import type { KategoriKeraguan } from "@/lib/prospects/rules";

/**
 * Dataset evaluasi klasifikasi prospek — 30 contoh berlabel manual (PRD 5.4):
 * seimbang 6 contoh per kategori utama (baterai, charging_jarak,
 * purnajual_jual_kembali, harga, lainnya), berasal dari skenario nyata chat +
 * rekomendasi + booking + permintaan "Minta dihubungi sales". Beberapa contoh
 * multi-label (kategori_lain) untuk menguji exact match himpunan kategori.
 *
 * LLM hanya dievaluasi pada kategori_utama, kategori_lain, alasan, confidence;
 * tingkat minat tidak dievaluasi dari LLM (diuji aturan kode di unit test).
 */

export type ContohKlasifikasi = {
  id: string;
  skenario: string;
  konteks: ProspekContext;
  label_kategori_utama: KategoriKeraguan;
  label_kategori_lain: KategoriKeraguan[];
};

const TEMPLATE_TIDAK_TAHU =
  "Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive.";

const DEALER_A = "Dealer Simulasi Jakarta Selatan (dummy)";
const DEALER_B = "Dealer Simulasi Jakarta Barat (dummy)";

function percakapan(...pertanyaan: string[]): ChatRingkasMessage[] {
  const pesan: ChatRingkasMessage[] = [];
  for (const q of pertanyaan) {
    pesan.push({ role: "user", isi: q });
    pesan.push({ role: "assistant", isi: TEMPLATE_TIDAK_TAHU });
  }
  return pesan;
}

function rekomendasi(
  budget: number,
  items?: Array<[nama: string, skor: number]>,
  status: "ok" | "tidak_ada_model" = "ok",
): ProspekContext["rekomendasi_terakhir"] {
  const daftar =
    items ??
    (status === "ok"
      ? ([
          ["VinFast VF 6 Eco", 97],
          ["VinFast VF e34", 95],
          ["VinFast VF 5", 92.5],
        ] as Array<[string, number]>)
      : []);
  return {
    budget,
    jarak_harian_km: 40,
    penumpang: 5,
    daya_rumah_va: 2200,
    status,
    items: daftar.map(([nama, skor], index) => ({
      rank: index + 1,
      nama,
      skor_total: skor,
    })),
  };
}

function booking(
  status: string,
  model = "VinFast VF 6 Eco",
  dealer = DEALER_A,
): ProspekContext["bookings"][number] {
  return { status, tanggal: "2026-12-31", slot: "10:00:00", dealer, model };
}

function permintaan(
  status = "baru",
  dealer = DEALER_A,
): ProspekContext["sales_requests"][number] {
  return { dealer, waktu: "2026-12-29T08:00:00.000Z", status };
}

function konteks(partial: Partial<ProspekContext>): ProspekContext {
  return {
    chat_messages: [],
    rekomendasi_terakhir: null,
    bookings: [],
    sales_requests: [],
    ...partial,
  };
}

export const KLASIFIKASI_EVAL_CONTOH: ContohKlasifikasi[] = [
  // ===========================================================================
  // baterai (6)
  // ===========================================================================
  {
    id: "B-01",
    skenario: "Keamanan baterai saat panas + booking diajukan",
    konteks: konteks({
      chat_messages: percakapan(
        "Baterai VF 6 aman tidak ya kalau sering kena panas di Jakarta?",
        "Kalau baterai rusak karena panas masih dilindungi garansi?",
      ),
      rekomendasi_terakhir: rekomendasi(450_000_000),
      bookings: [booking("diajukan")],
    }),
    label_kategori_utama: "baterai",
    label_kategori_lain: [],
  },
  {
    id: "B-02",
    skenario: "Garansi & penggantian baterai + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Garansi baterai VinFast dapat berapa tahun?",
        "Kalau baterai harus diganti, prosesnya bagaimana dan apakah kena biaya?",
      ),
      sales_requests: [permintaan("baru", DEALER_B)],
    }),
    label_kategori_utama: "baterai",
    label_kategori_lain: ["purnajual_jual_kembali"],
  },
  {
    id: "B-03",
    skenario: "Umur pakai baterai + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Umur pakai baterai lithium VinFast bisa sampai berapa tahun?",
        "Kalau sudah 5 tahun apakah baterai masih aman dipakai harian?",
      ),
      sales_requests: [permintaan("ditindaklanjuti", DEALER_A)],
    }),
    label_kategori_utama: "baterai",
    label_kategori_lain: [],
  },
  {
    id: "B-04",
    skenario: "Beli putus vs sewa baterai + rekomendasi + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Apakah baterai VinFast bisa disewa atau harus beli putus?",
        "Kalau disewa, biaya bulanannya bagaimana?",
      ),
      rekomendasi_terakhir: rekomendasi(350_000_000, [
        ["VinFast VF 5", 92.5],
        ["VinFast VF 3", 88],
      ]),
      sales_requests: [permintaan("baru", DEALER_B)],
    }),
    label_kategori_utama: "baterai",
    label_kategori_lain: ["harga"],
  },
  {
    id: "B-05",
    skenario: "Kekhawatiran SOH baterai di bawah 80% + booking dikonfirmasi",
    konteks: konteks({
      chat_messages: percakapan(
        "Kalau baterai sudah di bawah 80% apakah masih aman dipakai harian?",
        "Apakah baterai tetap awet untuk jarak tempuh 40 km per hari?",
      ),
      rekomendasi_terakhir: rekomendasi(420_000_000),
      bookings: [booking("dikonfirmasi")],
    }),
    label_kategori_utama: "baterai",
    label_kategori_lain: [],
  },
  {
    id: "B-06",
    skenario: "Biaya ganti baterai VF 3 + rekomendasi + booking selesai",
    konteks: konteks({
      chat_messages: percakapan(
        "Berapa biaya ganti baterai VF 3 kalau suatu saat rusak?",
        "Apakah ada program tukar tambah baterai lama?",
      ),
      rekomendasi_terakhir: rekomendasi(250_000_000, [["VinFast VF 3", 95]], "ok"),
      bookings: [booking("selesai", "VinFast VF 3")],
    }),
    label_kategori_utama: "baterai",
    label_kategori_lain: ["harga", "purnajual_jual_kembali"],
  },

  // ===========================================================================
  // charging_jarak (6)
  // ===========================================================================
  {
    id: "C-01",
    skenario: "Charging rumah 1300 VA + rekomendasi + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Kalau charge di rumah dengan daya listrik 1300 VA cukup tidak untuk VF 5?",
        "Waktu pengisian di rumah jadi berapa lama kalau daya segitu?",
      ),
      rekomendasi_terakhir: rekomendasi(350_000_000, [["VinFast VF 5", 92.5]]),
      sales_requests: [permintaan("baru", DEALER_A)],
    }),
    label_kategori_utama: "charging_jarak",
    label_kategori_lain: [],
  },
  {
    id: "C-02",
    skenario: "Range luar kota 300 km + booking diajukan",
    konteks: konteks({
      chat_messages: percakapan(
        "Jarak tempuh VF 6 cukup tidak untuk luar kota bolak-balik 300 km?",
        "Kalau AC menyala, apakah jarak tempuhnya berkurang banyak?",
      ),
      rekomendasi_terakhir: rekomendasi(450_000_000),
      bookings: [booking("diajukan")],
    }),
    label_kategori_utama: "charging_jarak",
    label_kategori_lain: ["baterai"],
  },
  {
    id: "C-03",
    skenario: "SPKLU jarang & waktu charging DC + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Di kota saya jarang SPKLU, apakah bisa charge di rumah saja?",
        "Kalau pakai charging DC di mall, berapa lama sampai penuh?",
      ),
      sales_requests: [permintaan("baru", DEALER_A)],
    }),
    label_kategori_utama: "charging_jarak",
    label_kategori_lain: [],
  },
  {
    id: "C-04",
    skenario: "Charge colokan rumah biasa + rekomendasi + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "VF 3 bisa charge di rumah pakai colokan listrik biasa?",
        "Apakah perlu pasang charger khusus di rumah?",
      ),
      rekomendasi_terakhir: rekomendasi(250_000_000, [["VinFast VF 3", 95]]),
      sales_requests: [permintaan("baru", DEALER_B)],
    }),
    label_kategori_utama: "charging_jarak",
    label_kategori_lain: ["baterai"],
  },
  {
    id: "C-05",
    skenario: "Waktu charging DC VF 6 + booking dikonfirmasi",
    konteks: konteks({
      chat_messages: percakapan(
        "Berapa lama charging VF 6 dari 10% ke 70% di charger DC?",
        "Apakah bisa full 100% di DC tanpa merusak baterai?",
      ),
      rekomendasi_terakhir: rekomendasi(450_000_000),
      bookings: [booking("dikonfirmasi")],
    }),
    label_kategori_utama: "charging_jarak",
    label_kategori_lain: ["baterai"],
  },
  {
    id: "C-06",
    skenario: "Jarak harian 80 km perlu charge tiap hari? + booking diajukan",
    konteks: konteks({
      chat_messages: percakapan(
        "Jarak tempuh harian saya 80 km, apakah perlu charge setiap hari?",
        "Berapa kali seminggu idealnya mengisi daya di rumah?",
      ),
      rekomendasi_terakhir: rekomendasi(420_000_000),
      bookings: [booking("diajukan")],
    }),
    label_kategori_utama: "charging_jarak",
    label_kategori_lain: [],
  },

  // ===========================================================================
  // purnajual_jual_kembali (6)
  // ===========================================================================
  {
    id: "P-01",
    skenario: "Bengkel resmi di Surabaya + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Di Surabaya ada bengkel resmi VinFast?",
        "Kalau servis rutin harus ke mana dan apakah ada jaringan bengkel lain?",
      ),
      sales_requests: [permintaan("baru", DEALER_A)],
    }),
    label_kategori_utama: "purnajual_jual_kembali",
    label_kategori_lain: [],
  },
  {
    id: "P-02",
    skenario: "Nilai jual kembali VF 5 + rekomendasi + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Kalau saya jual lagi VF 5 setelah 5 tahun, nilai jualnya masih bagus?",
        "Apakah harga jual kembali EV VinFast stabil?",
      ),
      rekomendasi_terakhir: rekomendasi(350_000_000, [["VinFast VF 5", 92.5]]),
      sales_requests: [permintaan("baru", DEALER_B)],
    }),
    label_kategori_utama: "purnajual_jual_kembali",
    label_kategori_lain: ["harga"],
  },
  {
    id: "P-03",
    skenario: "Ketersediaan suku cadang + booking dikonfirmasi",
    konteks: konteks({
      chat_messages: percakapan(
        "Kalau ada kerusakan, suku cadang VinFast tersedia di Indonesia?",
        "Berapa lama estimasi menunggu spare part impor?",
      ),
      rekomendasi_terakhir: rekomendasi(450_000_000),
      bookings: [booking("dikonfirmasi")],
    }),
    label_kategori_utama: "purnajual_jual_kembali",
    label_kategori_lain: [],
  },
  {
    id: "P-04",
    skenario: "Program trade-in + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Ada program tukar tambah dari mobil bensin saya ke VinFast?",
        "Bagaimana cara penilaian harga mobil lama untuk trade-in?",
      ),
      sales_requests: [permintaan("baru", DEALER_A)],
    }),
    label_kategori_utama: "purnajual_jual_kembali",
    label_kategori_lain: ["harga"],
  },
  {
    id: "P-05",
    skenario: "Garansi kendaraan & layanan purna jual + booking diajukan",
    konteks: konteks({
      chat_messages: percakapan(
        "Garansi kendaraan VF 6 berapa tahun dan layanan purna jualnya bagaimana?",
        "Kalau klaim garansi, harus bawa ke dealer tempat beli?",
      ),
      rekomendasi_terakhir: rekomendasi(450_000_000),
      bookings: [booking("diajukan")],
    }),
    label_kategori_utama: "purnajual_jual_kembali",
    label_kategori_lain: [],
  },
  {
    id: "P-06",
    skenario: "Biaya servis berkala vs bengkel umum + rekomendasi + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Biaya servis berkala VF 6 mahal tidak dibanding bengkel umum?",
        "Apakah servis di bengkel non-resmi memengaruhi garansi?",
      ),
      rekomendasi_terakhir: rekomendasi(450_000_000),
      sales_requests: [permintaan("ditindaklanjuti", DEALER_B)],
    }),
    label_kategori_utama: "purnajual_jual_kembali",
    label_kategori_lain: ["harga"],
  },

  // ===========================================================================
  // harga (6)
  // ===========================================================================
  {
    id: "H-01",
    skenario: "Budget 300 juta tidak dapat model + rekomendasi tidak_ada_model + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Budget saya 300 juta, dapat VF 5 tidak ya?",
        "Kalau kurang, apakah ada model lain yang lebih murah?",
      ),
      rekomendasi_terakhir: rekomendasi(300_000_000, undefined, "tidak_ada_model"),
      sales_requests: [permintaan("baru", DEALER_B)],
    }),
    label_kategori_utama: "harga",
    label_kategori_lain: [],
  },
  {
    id: "H-02",
    skenario: "Promo akhir tahun VF 6 + booking diajukan",
    konteks: konteks({
      chat_messages: percakapan(
        "Ada promo atau diskon akhir tahun untuk VF 6?",
        "Kalau bayar cash apakah ada potongan harga tambahan?",
      ),
      rekomendasi_terakhir: rekomendasi(480_000_000),
      bookings: [booking("diajukan")],
    }),
    label_kategori_utama: "harga",
    label_kategori_lain: [],
  },
  {
    id: "H-03",
    skenario: "Cicilan VF 5 + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Cicilan VF 5 per bulan berapa kalau DP 20%?",
        "Apakah ada program kredit bunga rendah?",
      ),
      sales_requests: [permintaan("baru", DEALER_A)],
    }),
    label_kategori_utama: "harga",
    label_kategori_lain: [],
  },
  {
    id: "H-04",
    skenario: "Biaya kepemilikan EV vs bensin + rekomendasi + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Biaya kepemilikan VF 3 vs mobil bensin lebih hemat mana?",
        "Berapa perkiraan pengeluaran listrik dan servis per bulan?",
      ),
      rekomendasi_terakhir: rekomendasi(250_000_000, [["VinFast VF 3", 95]]),
      sales_requests: [permintaan("baru", DEALER_A)],
    }),
    label_kategori_utama: "harga",
    label_kategori_lain: ["charging_jarak"],
  },
  {
    id: "H-05",
    skenario: "Banding harga VF 6 Plus vs VF 7 Eco + booking batal",
    konteks: konteks({
      chat_messages: percakapan(
        "Harga OTR VF 6 Plus dan VF 7 Eco selisihnya berapa?",
        "Kalau budget saya 520 juta, mana yang masuk?",
      ),
      rekomendasi_terakhir: rekomendasi(520_000_000, [
        ["VinFast VF 7 Eco", 94],
        ["VinFast VF 6 Plus", 92],
      ]),
      bookings: [booking("batal", "VinFast VF 7 Eco")],
    }),
    label_kategori_utama: "harga",
    label_kategori_lain: [],
  },
  {
    id: "H-06",
    skenario: "Harga sudah termasuk pajak/asuransi? + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Apakah harga OTR sudah termasuk pajak, asuransi, dan biaya pengiriman?",
        "Biaya tambahan apa saja yang harus saya siapkan?",
      ),
      sales_requests: [permintaan("baru", DEALER_B)],
    }),
    label_kategori_utama: "harga",
    label_kategori_lain: [],
  },

  // ===========================================================================
  // lainnya (6)
  // ===========================================================================
  {
    id: "L-01",
    skenario: "Pilihan warna VF 3 + booking diajukan",
    konteks: konteks({
      chat_messages: percakapan(
        "Ada warna apa saja untuk VF 3?",
        "Apakah warna tertentu harus inden lama?",
      ),
      rekomendasi_terakhir: rekomendasi(250_000_000, [["VinFast VF 3", 95]]),
      bookings: [booking("diajukan", "VinFast VF 3")],
    }),
    label_kategori_utama: "lainnya",
    label_kategori_lain: [],
  },
  {
    id: "L-02",
    skenario: "Ukuran bagasi untuk stroller + rekomendasi + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Bagasi VF 5 muat stroller bayi tidak?",
        "Kalau kursi belakang dilipat, ruangnya jadi berapa besar?",
      ),
      rekomendasi_terakhir: rekomendasi(350_000_000, [["VinFast VF 5", 92.5]]),
      sales_requests: [permintaan("baru", DEALER_A)],
    }),
    label_kategori_utama: "lainnya",
    label_kategori_lain: [],
  },
  {
    id: "L-03",
    skenario: "Jadwal test drive akhir pekan + booking diajukan",
    konteks: konteks({
      chat_messages: percakapan(
        "Bisa test drive di dealer akhir pekan?",
        "Apakah perlu bikin janji dulu atau bisa langsung datang?",
      ),
      bookings: [booking("diajukan")],
    }),
    label_kategori_utama: "lainnya",
    label_kategori_lain: [],
  },
  {
    id: "L-04",
    skenario: "Fitur keselamatan VF 6 + rekomendasi + booking dikonfirmasi",
    konteks: konteks({
      chat_messages: percakapan(
        "Fitur keselamatan apa saja yang ada di VF 6?",
        "Apakah ada airbag dan sensor parkir di semua varian?",
      ),
      rekomendasi_terakhir: rekomendasi(450_000_000),
      bookings: [booking("dikonfirmasi")],
    }),
    label_kategori_utama: "lainnya",
    label_kategori_lain: [],
  },
  {
    id: "L-05",
    skenario: "Kenyamanan interior VF 7 untuk perjalanan jauh + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Interior VF 7 nyaman tidak untuk perjalanan jauh sekeluarga?",
        "Kabinnya berisik atau senyap saat dipakai di tol?",
      ),
      sales_requests: [permintaan("baru", DEALER_B)],
    }),
    label_kategori_utama: "lainnya",
    label_kategori_lain: [],
  },
  {
    id: "L-06",
    skenario: "Cocok untuk pengendara mobil pertama + booking batal + permintaan sales",
    konteks: konteks({
      chat_messages: percakapan(
        "Apakah VF 5 cocok untuk orang yang baru pertama kali punya mobil?",
        "Apakah mudah diparkir untuk pengendara pemula?",
      ),
      rekomendasi_terakhir: rekomendasi(350_000_000, [["VinFast VF 5", 92.5]]),
      bookings: [booking("batal", "VinFast VF 5")],
      sales_requests: [permintaan("baru", DEALER_A)],
    }),
    label_kategori_utama: "lainnya",
    label_kategori_lain: [],
  },
];
