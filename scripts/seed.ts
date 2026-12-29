import "dotenv/config";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createAdminClient } from "../lib/supabase/admin";
import { reindexDocument } from "../lib/rag/reindex";

const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");

type Json = Record<string, unknown>;

async function readJsonArray(filePath: string): Promise<Json[]> {
  const raw = await readFile(filePath, "utf8");
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error(`${filePath} harus berupa array JSON`);
  }
  return parsed as Json[];
}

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

function wibDatePlus(days: number): string {
  const target = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(target);
}

const DEMO_USERS = [
  {
    email: "admin@demo.local",
    envPassword: "DEMO_ADMIN_PASSWORD",
    role: "admin",
    nama: "Admin Demo",
    telepon: "0800-0000-0001",
    dealerName: null,
  },
  {
    email: "sales1@demo.local",
    envPassword: "DEMO_SALES1_PASSWORD",
    role: "sales",
    nama: "Sales Dealer A (Demo)",
    telepon: "0800-0000-0002",
    dealerName: "Dealer Simulasi Jakarta Selatan (dummy)",
  },
  {
    email: "sales2@demo.local",
    envPassword: "DEMO_SALES2_PASSWORD",
    role: "sales",
    nama: "Sales Dealer B (Demo)",
    telepon: "0800-0000-0003",
    dealerName: "Dealer Simulasi Jakarta Barat (dummy)",
  },
  {
    email: "pembeli1@demo.local",
    envPassword: "DEMO_PEMBELI_PASSWORD",
    role: "pembeli",
    nama: "Pembeli Demo 1 — Baterai",
    telepon: "0800-0000-0011",
    dealerName: null,
  },
  {
    email: "pembeli2@demo.local",
    envPassword: "DEMO_PEMBELI_PASSWORD",
    role: "pembeli",
    nama: "Pembeli Demo 2 — Charging",
    telepon: "0800-0000-0012",
    dealerName: null,
  },
  {
    email: "pembeli3@demo.local",
    envPassword: "DEMO_PEMBELI_PASSWORD",
    role: "pembeli",
    nama: "Pembeli Demo 3 — Biaya Kepemilikan",
    telepon: "0800-0000-0013",
    dealerName: null,
  },
] as const;

type AdminClient = ReturnType<typeof createAdminClient>;

async function findAuthUserByEmail(supabase: AdminClient, email: string) {
  let page = 1;
  const perPage = 1000;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`Gagal membaca daftar auth user: ${error.message}`);
    const found = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (found) return found;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

async function main() {
  // 1. Validasi env password demo sebelum menyentuh database.
  const missing = DEMO_USERS.map((u) => u.envPassword).filter(
    (name, idx, arr) => arr.indexOf(name) === idx && !process.env[name]?.trim(),
  );
  if (missing.length > 0) {
    throw new Error(
      `Env password demo belum diisi di .env: ${missing.join(", ")}. Isi dulu sebelum seed.`,
    );
  }

  const supabase = createAdminClient();

  // 2. Models (data resmi terverifikasi).
  const models = await readJsonArray(path.join(DATA_DIR, "models.json"));
  const { error: modelsError } = await supabase
    .from("car_models")
    .upsert(models, { onConflict: "slug" });
  if (modelsError) throw new Error(`Seed car_models gagal: ${modelsError.message}`);

  const { data: modelRows, error: modelRowsError } = await supabase
    .from("car_models")
    .select("id, slug");
  if (modelRowsError) throw new Error(modelRowsError.message);
  const modelIdBySlug = new Map((modelRows ?? []).map((m) => [m.slug as string, m.id as string]));
  console.log(`car_models: ${models.length} baris di-upsert`);

  // 3. Dealers (dummy simulasi berlabel).
  const dealers = await readJsonArray(path.join(DATA_DIR, "dealers.json"));
  const { error: dealersError } = await supabase
    .from("dealers")
    .upsert(dealers, { onConflict: "nama" });
  if (dealersError) throw new Error(`Seed dealers gagal: ${dealersError.message}`);

  const { data: dealerRows, error: dealerRowsError } = await supabase
    .from("dealers")
    .select("id, nama");
  if (dealerRowsError) throw new Error(dealerRowsError.message);
  const dealerIdByName = new Map(
    (dealerRows ?? []).map((d) => [d.nama as string, d.id as string]),
  );
  console.log(`dealers: ${dealers.length} baris di-upsert (dummy simulasi)`);

  // 4. Dokumen RAG (hanya bila file .md resmi sudah tersedia).
  const docsDir = path.join(DATA_DIR, "documents");
  const docFiles = (await readdir(docsDir).catch(() => [] as string[])).filter(
    (f) => f.endsWith(".md") && f.toLowerCase() !== "readme.md",
  );
  let totalChunks = 0;
  for (const file of docFiles) {
    const raw = await readFile(path.join(docsDir, file), "utf8");
    const { meta, body } = parseFrontMatter(raw, file);
    const required = ["judul", "url_sumber", "kategori", "tanggal_ambil"];
    for (const key of required) {
      if (!meta[key]) throw new Error(`Front matter '${key}' kosong di data/documents/${file}`);
    }
    const { data: existing, error: findError } = await supabase
      .from("documents")
      .select("id")
      .eq("judul", meta.judul)
      .limit(1);
    if (findError) throw new Error(findError.message);

    const payload = {
      judul: meta.judul,
      url_sumber: meta.url_sumber,
      kategori: meta.kategori,
      tanggal_ambil: meta.tanggal_ambil,
      isi_markdown: body,
      aktif: true,
    };
    let documentId: string;
    if (existing && existing.length > 0) {
      documentId = existing[0].id as string;
      const { error } = await supabase
        .from("documents")
        .update(payload)
        .eq("id", documentId);
      if (error) throw new Error(`Update dokumen ${file} gagal: ${error.message}`);
    } else {
      const { data: inserted, error } = await supabase
        .from("documents")
        .insert(payload)
        .select("id")
        .single();
      if (error || !inserted) throw new Error(`Insert dokumen ${file} gagal: ${error?.message ?? "unknown"}`);
      documentId = inserted.id as string;
    }
    // Chunk + indeks leksikal (tanpa embedding) agar langsung bisa dirujuk chatbot.
    const reindexed = await reindexDocument(supabase, {
      id: documentId,
      judul: meta.judul,
      isi_markdown: body,
    });
    totalChunks += reindexed.chunks;
  }
  console.log(
    docFiles.length > 0
      ? `documents: ${docFiles.length} file diimpor + ${totalChunks} chunk diindeks`
      : "documents: belum ada file .md resmi — dilewati (placeholder di data/documents/README.md)",
  );

  // 5. Akun demo + profil.
  const profileIdByEmail = new Map<string, string>();
  for (const u of DEMO_USERS) {
    const password = process.env[u.envPassword]!.trim();
    let authUser = await findAuthUserByEmail(supabase, u.email);
    if (!authUser) {
      const { data, error } = await supabase.auth.admin.createUser({
        email: u.email,
        password,
        email_confirm: true,
        user_metadata: { nama: u.nama },
      });
      if (error || !data.user) {
        throw new Error(`Gagal membuat akun ${u.email}: ${error?.message ?? "unknown"}`);
      }
      authUser = data.user;
    } else {
      const { error } = await supabase.auth.admin.updateUserById(authUser.id, {
        password,
        email_confirm: true,
        user_metadata: { nama: u.nama },
      });
      if (error) throw new Error(`Gagal memperbarui akun ${u.email}: ${error.message}`);
    }

    const dealerId = u.dealerName ? dealerIdByName.get(u.dealerName) : null;
    if (u.dealerName && !dealerId) {
      throw new Error(`Dealer "${u.dealerName}" tidak ditemukan untuk ${u.email}`);
    }

    const { error: profileError } = await supabase.from("profiles").upsert(
      {
        id: authUser.id,
        nama: u.nama,
        email: u.email,
        telepon: u.telepon,
        role: u.role,
        dealer_id: dealerId ?? null,
      },
      { onConflict: "id" },
    );
    if (profileError) {
      throw new Error(`Gagal upsert profil ${u.email}: ${profileError.message}`);
    }
    profileIdByEmail.set(u.email, authUser.id);
  }
  console.log(`akun demo: ${DEMO_USERS.length} user + profil siap`);

  const adminId = profileIdByEmail.get("admin@demo.local")!;
  const sales1Id = profileIdByEmail.get("sales1@demo.local")!;
  const sales2Id = profileIdByEmail.get("sales2@demo.local")!;
  const pembeli1Id = profileIdByEmail.get("pembeli1@demo.local")!;
  const pembeli2Id = profileIdByEmail.get("pembeli2@demo.local")!;
  const pembeli3Id = profileIdByEmail.get("pembeli3@demo.local")!;
  const pembeliIds = [pembeli1Id, pembeli2Id, pembeli3Id];

  const dealerA = dealerIdByName.get("Dealer Simulasi Jakarta Selatan (dummy)")!;
  const dealerB = dealerIdByName.get("Dealer Simulasi Jakarta Barat (dummy)")!;

  const modelId = (slug: string) => {
    const id = modelIdBySlug.get(slug);
    if (!id) throw new Error(`Model slug "${slug}" tidak ada di car_models`);
    return id;
  };

  // 6. Bersihkan data contoh lama milik akun pembeli demo agar seed idempoten.
  for (const table of [
    "notifications",
    "concerns",
    "sales_requests",
    "bookings",
    "chat_sessions",
    "recommendations",
  ]) {
    const { error } = await supabase.from(table).delete().in("user_id", pembeliIds);
    if (error) throw new Error(`Bersihkan ${table} gagal: ${error.message}`);
  }
  await supabase.from("events").delete().contains("props", { seed: true });

  const templateAnswer =
    "Maaf, saya belum menemukan informasi itu di dokumen resmi yang tersedia. Anda bisa bertanya langsung ke sales atau mencoba booking test drive.";

  // 7. Skenario 1 — pembeli1: booking diajukan => tingkat_minat tinggi.
  {
    const { data: rec, error: recError } = await supabase
      .from("recommendations")
      .insert({
        user_id: pembeli1Id,
        budget: 450_000_000,
        jarak_harian_km: 40,
        penumpang: 5,
        daya_rumah_va: 2200,
        status: "ok",
      })
      .select("id")
      .single();
    if (recError || !rec) throw new Error(recError?.message ?? "gagal insert rekomendasi");

    const { error: itemsError } = await supabase.from("recommendation_items").insert([
      {
        recommendation_id: rec.id,
        model_id: modelId("vf-6-eco"),
        rank: 1,
        skor_total: 97,
        skor_budget: 100,
        skor_jarak: 100,
        skor_penumpang: 100,
        skor_daya: 80,
        flags: [],
        alasan:
          "Harga masuk budget, jarak tempuh 470 km cukup untuk 40 km/hari, 5 kursi sesuai 5 penumpang, dan pengisian di rumah sekitar 3 jam.",
        sumber_alasan: "template",
      },
      {
        recommendation_id: rec.id,
        model_id: modelId("vf-e34"),
        rank: 2,
        skor_total: 97,
        skor_budget: 100,
        skor_jarak: 100,
        skor_penumpang: 100,
        skor_daya: 80,
        flags: [],
        alasan:
          "Harga masuk budget, jarak tempuh 318 km cukup untuk 40 km/hari, 5 kursi sesuai 5 penumpang, dan pengisian di rumah sekitar 3 jam.",
        sumber_alasan: "template",
      },
      {
        recommendation_id: rec.id,
        model_id: modelId("vf-5-eco"),
        rank: 3,
        skor_total: 92.5,
        skor_budget: 100,
        skor_jarak: 100,
        skor_penumpang: 100,
        skor_daya: 50,
        flags: ["data belum tersedia: daya AC"],
        alasan:
          "Harga masuk budget, jarak tempuh 260 km cukup untuk 40 km/hari, dan 5 kursi sesuai 5 penumpang. Data daya AC belum tersedia sehingga skor daya diberi nilai netral.",
        sumber_alasan: "template",
      },
    ]);
    if (itemsError) throw new Error(itemsError.message);

    const { data: session, error: sessionError } = await supabase
      .from("chat_sessions")
      .insert({
        user_id: pembeli1Id,
        judul: "Keamanan baterai VF 6",
        consent_followup: true,
        consented_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (sessionError || !session) throw new Error(sessionError?.message ?? "gagal insert sesi");

    const { error: messagesError } = await supabase.from("chat_messages").insert([
      {
        session_id: session.id,
        role: "user",
        isi: "Apakah baterai VF 6 aman dan berapa lama garansinya?",
      },
      {
        session_id: session.id,
        role: "assistant",
        isi: templateAnswer,
        sumber: [],
        kategori_jawaban: "tidak_tahu",
        latency_ms: 1200,
      },
    ]);
    if (messagesError) throw new Error(messagesError.message);

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .insert({
        user_id: pembeli1Id,
        model_id: modelId("vf-6-eco"),
        dealer_id: dealerA,
        tanggal: wibDatePlus(2),
        slot: "10:00:00",
        status: "diajukan",
        catatan: "Mencoba test drive bersama keluarga.",
        consent_followup: true,
      })
      .select("id")
      .single();
    if (bookingError || !booking) throw new Error(bookingError?.message ?? "gagal insert booking");

    const { error: historyError } = await supabase.from("booking_status_history").insert({
      booking_id: booking.id,
      status_lama: null,
      status_baru: "diajukan",
      diubah_oleh: pembeli1Id,
    });
    if (historyError) throw new Error(historyError.message);

    const { error: concernError } = await supabase.from("concerns").insert({
      user_id: pembeli1Id,
      kategori_utama: "baterai",
      kategori_lain: ["charging_jarak"],
      tingkat_minat: "tinggi",
      alasan:
        "Menanyakan keamanan dan garansi baterai VF 6, serta membandingkan jarak tempuh.",
      confidence: 0.82,
      sumber_data: ["chat", "rekomendasi", "booking"],
      status: "terklasifikasi",
      model_version: "seed-dummy-v1",
    });
    if (concernError) throw new Error(concernError.message);

    const { error: notifError } = await supabase.from("notifications").insert({
      user_id: sales1Id,
      tipe: "booking_baru",
      judul: "Booking test drive baru",
      isi: "Pembeli Demo 1 — Baterai mengajukan booking VF 6 Eco di Dealer Simulasi Jakarta Selatan (dummy).",
      link: "/sales/booking",
      dibaca: false,
    });
    if (notifError) throw new Error(notifError.message);
  }

  // 8. Skenario 2 — pembeli2: sales_requests saja => tingkat_minat sedang (dealer B).
  {
    const { data: session, error: sessionError } = await supabase
      .from("chat_sessions")
      .insert({
        user_id: pembeli2Id,
        judul: "Charging di rumah",
        consent_followup: true,
        consented_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (sessionError || !session) throw new Error(sessionError?.message ?? "gagal insert sesi");

    const { error: messagesError } = await supabase.from("chat_messages").insert([
      {
        session_id: session.id,
        role: "user",
        isi: "Kalau charge di rumah dengan daya 1300 VA cukup tidak ya?",
      },
      {
        session_id: session.id,
        role: "assistant",
        isi: templateAnswer,
        sumber: [],
        kategori_jawaban: "tidak_tahu",
        latency_ms: 1100,
      },
    ]);
    if (messagesError) throw new Error(messagesError.message);

    const { error: requestError } = await supabase.from("sales_requests").insert({
      user_id: pembeli2Id,
      dealer_id: dealerB,
      session_id: session.id,
      consent_followup: true,
      status: "baru",
    });
    if (requestError) throw new Error(requestError.message);

    const { error: concernError } = await supabase.from("concerns").insert({
      user_id: pembeli2Id,
      kategori_utama: "charging_jarak",
      kategori_lain: ["baterai"],
      tingkat_minat: "sedang",
      alasan:
        "Menanyakan kecukupan daya listrik rumah untuk charging dan jarak tempuh harian.",
      confidence: 0.76,
      sumber_data: ["chat", "permintaan_sales"],
      status: "terklasifikasi",
      model_version: "seed-dummy-v1",
    });
    if (concernError) throw new Error(concernError.message);

    const { error: notifError } = await supabase.from("notifications").insert({
      user_id: sales2Id,
      tipe: "permintaan_sales",
      judul: "Permintaan dihubungi sales",
      isi: "Pembeli Demo 2 — Charging meminta dihubungi sales Dealer Simulasi Jakarta Barat (dummy).",
      link: "/sales/prospek",
      dibaca: false,
    });
    if (notifError) throw new Error(notifError.message);
  }

  // 9. Skenario 3 — pembeli3: rekomendasi + chat ber-consent tanpa booking/request => rendah.
  {
    const { data: rec, error: recError } = await supabase
      .from("recommendations")
      .insert({
        user_id: pembeli3Id,
        budget: 350_000_000,
        jarak_harian_km: 25,
        penumpang: 4,
        daya_rumah_va: 900,
        status: "ok",
      })
      .select("id")
      .single();
    if (recError || !rec) throw new Error(recError?.message ?? "gagal insert rekomendasi");

    const { error: itemsError } = await supabase.from("recommendation_items").insert({
      recommendation_id: rec.id,
      model_id: modelId("vf-5-eco"),
      rank: 1,
      skor_total: 92.5,
      skor_budget: 100,
      skor_jarak: 100,
      skor_penumpang: 100,
      skor_daya: 50,
      flags: ["data belum tersedia: daya AC"],
      alasan:
        "Harga masuk budget, jarak tempuh 260 km cukup untuk 25 km/hari, dan 5 kursi sesuai 4 penumpang. Data daya AC belum tersedia sehingga skor daya diberi nilai netral.",
      sumber_alasan: "template",
    });
    if (itemsError) throw new Error(itemsError.message);

    const { data: session, error: sessionError } = await supabase
      .from("chat_sessions")
      .insert({
        user_id: pembeli3Id,
        judul: "Biaya kepemilikan",
        consent_followup: true,
        consented_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (sessionError || !session) throw new Error(sessionError?.message ?? "gagal insert sesi");

    const { error: messagesError } = await supabase.from("chat_messages").insert([
      {
        session_id: session.id,
        role: "user",
        isi: "Berapa perkiraan biaya servis dan nilai jual kembali VF 5?",
      },
      {
        session_id: session.id,
        role: "assistant",
        isi: templateAnswer,
        sumber: [],
        kategori_jawaban: "tidak_tahu",
        latency_ms: 1000,
      },
    ]);
    if (messagesError) throw new Error(messagesError.message);

    const { error: concernError } = await supabase.from("concerns").insert({
      user_id: pembeli3Id,
      kategori_utama: "harga",
      kategori_lain: ["purnajual_jual_kembali"],
      tingkat_minat: "rendah",
      alasan: "Menanyakan biaya kepemilikan dan nilai jual kembali.",
      confidence: 0.7,
      sumber_data: ["chat", "rekomendasi"],
      status: "terklasifikasi",
      model_version: "seed-dummy-v1",
    });
    if (concernError) throw new Error(concernError.message);
  }

  // 10. Events dummy untuk funnel KPI (berlabel seed).
  const { error: eventsError } = await supabase.from("events").insert([
    { user_id: null, anon_id: "demo-anon-1", name: "page_view", props: { seed: true, path: "/" } },
    { user_id: null, anon_id: "demo-anon-2", name: "page_view", props: { seed: true, path: "/" } },
    { user_id: pembeli1Id, anon_id: "demo-anon-1", name: "recommendation_completed", props: { seed: true } },
    { user_id: pembeli3Id, anon_id: "demo-anon-2", name: "recommendation_completed", props: { seed: true } },
    { user_id: pembeli1Id, anon_id: "demo-anon-1", name: "booking_created", props: { seed: true } },
  ]);
  if (eventsError) throw new Error(eventsError.message);

  // Referensi agar adminId tetap terpakai untuk validasi keberadaan profil admin.
  if (!adminId) throw new Error("Profil admin demo tidak ditemukan");

  console.log("Seed selesai:");
  console.log("- 9 model resmi, 4 dealer dummy simulasi");
  console.log("- 6 akun demo (admin, sales1, sales2, pembeli1-3)");
  console.log("- prospek contoh: pembeli1 tinggi (booking), pembeli2 sedang (permintaan sales), pembeli3 rendah");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
