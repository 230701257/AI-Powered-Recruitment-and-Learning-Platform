import type { ExtractedPage } from "../documentText";

export interface TextChunk {
  text: string;
  page: number | null;
  chunkIndex: number;
}

export interface ChunkOptions {
  chunkSize: number;
  chunkOverlap: number;
  minChunkSize?: number;
}

/** Splits text into sentence-like units, keeping paragraph breaks as boundaries. */
const toUnits = (text: string, maxLen: number): string[] => {
  const units: string[] = [];
  for (const para of text.split(/\n{2,}/)) {
    const p = para.replace(/\s*\n\s*/g, " ").trim();
    if (!p) continue;
    // sentence split that keeps the terminator; avoids splitting on "e.g." / decimals reasonably
    const sentences = p.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) ?? [p];
    for (const s of sentences) {
      const sentence = s.trim();
      if (!sentence) continue;
      if (sentence.length <= maxLen) {
        units.push(sentence);
      } else {
        // very long "sentence" (code, tables, no punctuation): hard-split on words
        let buf = "";
        for (const word of sentence.split(/\s+/)) {
          if ((buf + " " + word).trim().length > maxLen) {
            if (buf) units.push(buf.trim());
            buf = word.length > maxLen ? word.slice(0, maxLen) : word;
          } else {
            buf = (buf + " " + word).trim();
          }
        }
        if (buf) units.push(buf.trim());
      }
    }
  }
  return units;
};

/**
 * Recursive-style chunker: packs sentences into ~chunkSize character chunks and carries a
 * sentence-aligned overlap into the next chunk so context is not lost at boundaries.
 * Chunks never span pages, so page citations stay accurate.
 */
export const chunkPages = (pages: ExtractedPage[], options: ChunkOptions): TextChunk[] => {
  const { chunkSize, chunkOverlap } = options;
  const minChunk = options.minChunkSize ?? Math.floor(chunkSize * 0.15);
  if (chunkSize < 100) throw new Error("chunkSize must be at least 100 characters");
  const overlap = Math.min(Math.max(0, chunkOverlap), Math.floor(chunkSize / 2));

  const chunks: TextChunk[] = [];
  let index = 0;

  for (const page of pages) {
    const units = toUnits(page.text, chunkSize);
    let current: string[] = [];
    let currentLen = 0;

    const flush = (final: boolean) => {
      const text = current.join(" ").trim();
      if (!text) return;
      chunks.push({ text, page: page.page, chunkIndex: index++ });
      if (final) {
        current = [];
        currentLen = 0;
        return;
      }
      // carry overlap: trailing sentences totalling <= overlap characters
      const carried: string[] = [];
      let len = 0;
      for (let i = current.length - 1; i >= 0; i--) {
        if (len + current[i].length + 1 > overlap) break;
        carried.unshift(current[i]);
        len += current[i].length + 1;
      }
      current = carried;
      currentLen = len;
    };

    for (const unit of units) {
      if (currentLen + unit.length + 1 > chunkSize && current.length > 0) flush(false);
      current.push(unit);
      currentLen += unit.length + 1;
    }

    // Final chunk of the page. If it is just overlap carried from the previous chunk, don't re-emit it.
    const tail = current.join(" ").trim();
    const last = chunks[chunks.length - 1];
    const tailIsOnlyOverlap = last && last.page === page.page && last.text.endsWith(tail);
    if (tail && !tailIsOnlyOverlap) {
      if (tail.length < minChunk && last && last.page === page.page && last.text.length + tail.length < chunkSize * 1.3) {
        last.text = `${last.text} ${tail}`;
      } else {
        chunks.push({ text: tail, page: page.page, chunkIndex: index++ });
      }
    }
  }
  return chunks;
};
