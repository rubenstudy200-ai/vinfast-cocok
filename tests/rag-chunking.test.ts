import { describe, expect, it } from "vitest";
import {
  CHUNK_MAX_WORDS,
  CHUNK_OVERLAP_WORDS,
  chunkMarkdown,
} from "@/lib/rag/chunking";

function words(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
}

describe("chunkMarkdown — pemecahan per heading", () => {
  it("memisahkan chunk per heading Markdown dan membawa heading sebagai konteks", () => {
    const md = [
      "# VF 5",
      "",
      "Intro singkat tentang VF 5.",
      "",
      "## Harga",
      "",
      "Harga OTR VF 5 adalah Rp 230.130.000.",
      "",
      "## Jarak tempuh",
      "",
      "Jarak tempuh VF 5 adalah 260 km (NEDC).",
    ].join("\n");

    const chunks = chunkMarkdown(md);
    expect(chunks).toHaveLength(3);
    expect(chunks.map((c) => c.urutan)).toEqual([0, 1, 2]);
    expect(chunks[0].heading).toBe("# VF 5");
    expect(chunks[0].isi).toContain("# VF 5");
    expect(chunks[0].isi).toContain("Intro singkat");
    expect(chunks[1].heading).toBe("## Harga");
    expect(chunks[1].isi).toContain("Rp 230.130.000");
    expect(chunks[2].isi).toContain("260 km");
  });

  it("mempertahankan dokumen pendek sebagai satu chunk per section", () => {
    const chunks = chunkMarkdown("## Garansi\n\nGaransi baterai 8 tahun.");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].heading).toBe("## Garansi");
    expect(chunks[0].isi).toBe("## Garansi\n\nGaransi baterai 8 tahun.");
    expect(chunks[0].wordCount).toBe(6);
  });

  it("mengembalikan array kosong untuk dokumen kosong", () => {
    expect(chunkMarkdown("")).toEqual([]);
    expect(chunkMarkdown("   \n\n  ")).toEqual([]);
  });

  it("tidak menganggap baris pagar kode sebagai heading", () => {
    const md = "## Contoh\n\n```\n# bukan heading\nisi kode\n```";
    const chunks = chunkMarkdown(md);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].heading).toBe("## Contoh");
  });
});

describe("chunkMarkdown — batas kata & overlap", () => {
  it("memecah section panjang dan menambahkan overlap 60 kata", () => {
    const body = words("kata", 1200).join(" ");
    const md = `## Panjang\n\n${body}`;
    const chunks = chunkMarkdown(md);

    expect(chunks.length).toBeGreaterThanOrEqual(3);
    // urutan berurutan
    expect(chunks.map((c) => c.urutan)).toEqual(chunks.map((_, i) => i));
    // setiap chunk tidak jauh melebihi 500 kata (+ overlap 60 + heading)
    for (const c of chunks) {
      expect(c.wordCount).toBeLessThanOrEqual(
        CHUNK_MAX_WORDS + CHUNK_OVERLAP_WORDS + 4,
      );
      expect(c.wordCount).toBeGreaterThan(0);
    }

    // ekor 60 kata chunk pertama muncul lagi di awal chunk kedua
    const firstWords = chunks[0].isi.split(/\s+/);
    const tail = firstWords.slice(-CHUNK_OVERLAP_WORDS).join(" ");
    expect(chunks[1].isi).toContain(tail);

    // heading hanya ditempel di chunk pertama section
    expect(chunks[0].isi.startsWith("## Panjang")).toBe(true);
    expect(chunks[1].isi.startsWith("## Panjang")).toBe(false);

    // seluruh kata asli tetap tercakup
    const allText = chunks.map((c) => c.isi).join(" ");
    for (const probe of ["kata1", "kata600", "kata1200"]) {
      expect(allText).toContain(probe);
    }
  });

  it("memotong blok teks tunggal yang lebih dari 500 kata", () => {
    const md = words("panjang", 1100).join(" ");
    const chunks = chunkMarkdown(md);
    expect(chunks.length).toBeGreaterThanOrEqual(3);
    expect(chunks.every((c) => c.wordCount <= CHUNK_MAX_WORDS + CHUNK_OVERLAP_WORDS)).toBe(true);
  });
});

describe("chunkMarkdown — tabel tidak dipisah", () => {
  it("tabel kecil tetap utuh dalam satu chunk bersama paragrafnya", () => {
    const tableRows = Array.from(
      { length: 30 },
      (_, i) => `| Model ${i + 1} | Rp ${(i + 1) * 10}.000.000 | 2${i}0 km |`,
    );
    const table = ["| Model | Harga | Jarak |", "|---|---|---|", ...tableRows].join("\n");
    const md = [
      "## Daftar harga",
      "",
      words("pembuka", 120).join(" "),
      "",
      table,
      "",
      words("penutup", 120).join(" "),
    ].join("\n");

    const chunks = chunkMarkdown(md);
    expect(chunks.length).toBeGreaterThan(1);

    const tableChunks = chunks.filter((c) => c.isi.includes("| Model | Harga | Jarak |"));
    expect(tableChunks).toHaveLength(1);
    const containing = tableChunks[0].isi;
    expect(containing).toContain("| Model 1 |");
    expect(containing).toContain("| Model 15 |");
    expect(containing).toContain("| Model 30 |");
  });

  it("tabel raksasa (>500 kata) tidak dipecah meski melebihi batas kata", () => {
    const rows = Array.from(
      { length: 220 },
      (_, i) => `| Model ${i + 1} | Rp ${(i + 1) * 10}.000.000 | 2${i}0 km |`,
    );
    const md = ["## Tabel besar", "", "| Model | Harga | Jarak |", "|---|---|---|", ...rows].join(
      "\n",
    );
    const chunks = chunkMarkdown(md);
    expect(chunks.length).toBeGreaterThanOrEqual(1);
    const tableChunks = chunks.filter((c) => c.isi.includes("| Model 1 |"));
    expect(tableChunks).toHaveLength(1);
    const containing = tableChunks[0].isi;
    expect(containing).toContain("| Model 1 |");
    expect(containing).toContain("| Model 110 |");
    expect(containing).toContain("| Model 220 |");
  });
});
