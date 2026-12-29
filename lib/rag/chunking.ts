/**
 * Chunking dokumen Markdown untuk RAG leksikal (PRD 5.2).
 *
 * Aturan:
 * - pecah per heading Markdown (#, ##, ...);
 * - maksimal ±500 kata per chunk;
 * - overlap 60 kata dari ekor chunk sebelumnya ke awal chunk berikutnya;
 * - baris tabel Markdown tidak pernah dipisah ke chunk berbeda (tabel besar
 *   boleh melebihi batas kata agar tetap utuh dalam satu chunk).
 */

export const CHUNK_MAX_WORDS = 500;
export const CHUNK_OVERLAP_WORDS = 60;

export type MarkdownChunk = {
  urutan: number;
  heading: string | null;
  isi: string;
  wordCount: number;
};

type Section = {
  heading: string | null;
  lines: string[];
};

type Block = {
  type: "text" | "table";
  text: string;
  words: string[];
};

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function wordsOf(text: string): string[] {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/) : [];
}

function parseSections(markdown: string): Section[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const sections: Section[] = [];
  let current: Section = { heading: null, lines: [] };
  let inFence = false;

  const push = () => {
    if (current.heading !== null || current.lines.some((l) => l.trim() !== "")) {
      sections.push(current);
    }
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const match = !inFence ? line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/) : null;
    if (match) {
      push();
      current = { heading: `${match[1]} ${match[2].trim()}`, lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  push();

  return sections;
}

function toBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  let buffer: string[] = [];
  let bufferType: "text" | "table" | null = null;

  const flush = () => {
    if (bufferType && buffer.join("\n").trim() !== "") {
      const text = buffer.join("\n").trim();
      blocks.push({ type: bufferType, text, words: wordsOf(text) });
    }
    buffer = [];
    bufferType = null;
  };

  for (const line of lines) {
    const isTable = /^\s*\|/.test(line);
    if (isTable) {
      if (bufferType !== "table") flush();
      bufferType = "table";
      buffer.push(line);
    } else if (line.trim() === "") {
      flush();
    } else {
      if (bufferType !== "text") flush();
      bufferType = "text";
      buffer.push(line);
    }
  }
  flush();

  return blocks;
}

function tailWords(text: string, n: number): string {
  const words = wordsOf(text);
  if (words.length <= n) return words.join(" ");
  return words.slice(words.length - n).join(" ");
}

function chunkSection(section: Section): string[] {
  const prefix = section.heading;
  const prefixWords = prefix ? countWords(prefix) : 0;
  const blocks = toBlocks(section.lines);
  const bodyWords = blocks.reduce((sum, b) => sum + b.words.length, 0);

  if (bodyWords + prefixWords <= CHUNK_MAX_WORDS) {
    const body = blocks.map((b) => b.text).join("\n\n").trim();
    if (!body && !prefix) return [];
    return [[prefix, body].filter(Boolean).join("\n\n")];
  }

  const chunks: string[] = [];
  let current: Block[] = [];
  let currentWords = 0;
  let overlap: string | null = null;

  const emit = () => {
    if (current.length === 0 && !overlap) return;
    const parts: string[] = [];
    // Heading section ditempel di chunk pertama section agar konteksnya jelas.
    if (prefix && chunks.length === 0) parts.push(prefix);
    if (overlap) parts.push(overlap);
    parts.push(...current.map((b) => b.text));
    const content = parts.join("\n\n").trim();
    if (content) chunks.push(content);
    overlap = content ? tailWords(content, CHUNK_OVERLAP_WORDS) : null;
    current = [];
    currentWords = 0;
  };

  for (const block of blocks) {
    const blockWords = block.words.length;
    if (blockWords <= CHUNK_MAX_WORDS) {
      if (currentWords > 0 && currentWords + blockWords > CHUNK_MAX_WORDS) {
        emit();
      }
      current.push(block);
      currentWords += blockWords;
      continue;
    }

    // Blok lebih besar dari batas kata.
    if (block.type === "table") {
      // Baris tabel tidak boleh terpisah: biarkan tabel besar jadi satu chunk.
      if (currentWords > 0) emit();
      current.push(block);
      currentWords += blockWords;
      emit();
      continue;
    }

    // Blok teks panjang: potong per kata.
    let index = 0;
    while (index < block.words.length) {
      const room = CHUNK_MAX_WORDS - currentWords;
      if (room <= 0) {
        emit();
        continue;
      }
      const take = Math.min(room, block.words.length - index);
      const piece = block.words.slice(index, index + take).join(" ");
      current.push({ type: "text", text: piece, words: wordsOf(piece) });
      currentWords += take;
      index += take;
      if (currentWords >= CHUNK_MAX_WORDS) emit();
    }
  }

  if (current.length > 0) emit();

  return chunks;
}

/** Pecah Markdown menjadi chunk berurutan (urutan mulai 0). */
export function chunkMarkdown(markdown: string): MarkdownChunk[] {
  const result: MarkdownChunk[] = [];
  for (const section of parseSections(markdown)) {
    for (const isi of chunkSection(section)) {
      result.push({
        urutan: result.length,
        heading: section.heading,
        isi,
        wordCount: countWords(isi),
      });
    }
  }
  return result;
}
