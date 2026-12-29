/**
 * Deteksi sapaan & obrolan ringan (small talk) agar chatbot bisa merespons
 * layaknya sales yang santai tapi profesional tanpa memanggil retrieval/LLM.
 * Hanya berlaku untuk pesan pendek yang tidak mengandung kata topik produk;
 * pertanyaan produk tetap masuk pipeline RAG biasa.
 */

export type SmallTalkKind = "sapaan" | "terima_kasih" | "pamit" | "identitas";

const TOPIK_RE =
  /\b(harga|harganya|rp|juta|jutaan|promo|diskon|baterai|garansi|servis|perawatan|charge|charging|cas|ngecas|pengisian|daya|listrik|va|jarak|tempuh|km|kursi|penumpang|bagasi|tenaga|torsi|akselerasi|fitur|airbag|keselamatan|buyback|rvg|jual|kembali|model|varian|vf|vfe|limo|mpv|banding|beda|bedanya|perbandingan|simulasi|booking|test drive|dealer|sales|kredit|cicilan|asuransi|pajak|warna|dimensi|spesifikasi|motor|mobil)\b/;

const SAPAAN_RE =
  /^(hai+|halo+|hallo+|helo+|hello+|hi+|pagi|siang|sore|malam|selamat (pagi|siang|sore|malam)|assalamualaikum|assalamu'alaikum|permisi|punten|tes|test)\b/;
const TERIMA_KASIH_RE =
  /\b(terima kasih|terimakasih|makasih|makasi|thanks|thank you|thx|oke|ok|okay|okey|sip|siap|mantap|baik|baiklah|noted)\b/;
const PAMIT_RE = /\b(dadah|sampai jumpa|sampai ketemu|bye|selamat tinggal|pamit|sudah cukup|cukup ya|segitu dulu)\b/;
const IDENTITAS_RE =
  /\b(kamu siapa|anda siapa|siapa kamu|siapa anda|kamu itu apa|anda itu apa|bisa bantu apa|bisa apa|kamu bisa apa|fitur kamu|tugasmu|kamu sales|anda sales|kamu bot|kamu robot)\b/;

export function detectSmallTalk(message: string): SmallTalkKind | null {
  const raw = message.toLowerCase().normalize("NFKC").trim();
  if (!raw) return null;
  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length > 10) return null;
  if (TOPIK_RE.test(raw)) return null;

  if (IDENTITAS_RE.test(raw)) return "identitas";
  if (PAMIT_RE.test(raw)) return "pamit";
  if (SAPAAN_RE.test(raw)) return "sapaan";
  if (TERIMA_KASIH_RE.test(raw)) return "terima_kasih";
  return null;
}

const REPLIES: Record<SmallTalkKind, readonly string[]> = {
  sapaan: [
    "Halo, Kak! Senang bertemu Anda. Saya asisten sales VinFast Cocok, siap bantu cari mobil listrik VinFast yang paling pas. Mau tanya harga, bandingkan model, atau langsung jadwalkan test drive, Kak?",
    "Hai, Kak! Terima kasih sudah mampir. Saya bisa bantu jelaskan model VinFast, harga, spesifikasi, sampai simulasi biaya. Ada yang ingin ditanyakan dulu, Kak?",
    "Selamat datang, Kak! Saya siap temani Anda memilih mobil listrik VinFast. Mau mulai dari lihat pilihan model, cek harga, atau tanya-tanya dulu, Kak?",
  ],
  terima_kasih: [
    "Sama-sama, Kak! Senang bisa bantu. Kalau masih ada yang ingin ditanyakan soal model VinFast, harga, garansi, atau mau jadwalkan test drive, tinggal chat saja ya, Kak.",
    "Baik, Kak, dengan senang hati! Semoga informasinya membantu. Kalau butuh perbandingan model atau simulasi biaya, saya siap bantu lagi.",
  ],
  pamit: [
    "Baik, Kak, terima kasih sudah mampir! Semoga harinya menyenangkan. Kalau nanti butuh bantuan soal mobil listrik VinFast atau mau test drive, saya siap bantu lagi, Kak.",
    "Siap, Kak! Hati-hati di jalan. Kalau nanti ada pertanyaan soal VinFast lagi, jangan sungkan chat ya, Kak.",
  ],
  identitas: [
    "Saya asisten virtual VinFast Cocok, Kak — siap bantu layaknya sales: jelaskan model dan varian VinFast, harga OTR, spesifikasi, perbandingan model, pengisian daya, garansi, promo, sampai bantu arahkan ke booking test drive.",
    "Saya asisten sales virtual VinFast Cocok, Kak. Tugas saya bantu Anda memahami produk VinFast dan memilih model yang cocok. Mau mulai tanya apa dulu, Kak?",
  ],
};

/** Balasan ramah-deterministik (variasi dipilih dari isi pesan agar tidak monoton). */
export function smalltalkReply(kind: SmallTalkKind, message: string): string {
  const pool = REPLIES[kind];
  const sum = [...message].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return pool[sum % pool.length] as string;
}
