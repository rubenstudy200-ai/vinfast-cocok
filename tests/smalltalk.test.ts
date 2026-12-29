import { describe, expect, it } from "vitest";
import { detectSmallTalk, smalltalkReply } from "@/lib/rag/smalltalk";

describe("small talk chatbot gaya sales", () => {
  it("mendeteksi sapaan, terima kasih, pamit, dan identitas", () => {
    expect(detectSmallTalk("halo")).toBe("sapaan");
    expect(detectSmallTalk("Halo kak!")).toBe("sapaan");
    expect(detectSmallTalk("selamat pagi min")).toBe("sapaan");
    expect(detectSmallTalk("terima kasih")).toBe("terima_kasih");
    expect(detectSmallTalk("oke siap")).toBe("terima_kasih");
    expect(detectSmallTalk("dadah")).toBe("pamit");
    expect(detectSmallTalk("kamu siapa?")).toBe("identitas");
    expect(detectSmallTalk("bisa bantu apa aja?")).toBe("identitas");
  });

  it("tidak menangkap pertanyaan produk yang diawali sapaan", () => {
    expect(detectSmallTalk("halo berapa harga VF 5?")).toBeNull();
    expect(detectSmallTalk("halo kak, minta perbandingan vf5 dan vf6")).toBeNull();
    expect(detectSmallTalk("oke, kalau garansi baterainya berapa lama?")).toBeNull();
    expect(detectSmallTalk("")).toBeNull();
    expect(
      detectSmallTalk(
        "halo saya mau tanya banyak hal tentang mobil listrik vinfast mulai dari harga baterai garansi dan test drive",
      ),
    ).toBeNull();
  });

  it("membalas dengan sapaan santai profesional yang menyebut VinFast", () => {
    const r = smalltalkReply("sapaan", "halo");
    expect(r.toLowerCase()).toContain("kak");
    expect(r).toContain("VinFast");
    expect(smalltalkReply("identitas", "kamu siapa")).toContain("sales");
  });
});
