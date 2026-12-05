import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { logger } from "../../utils/logger";

export interface Embedder {
  /** Stable identifier; used in the Chroma collection name so vectors of different models never mix. */
  readonly id: string;
  readonly dimension: number;
  embed(texts: string[]): Promise<number[][]>;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

// ------------------------------------------------------------------ local transformer model

/** @huggingface/transformers is ESM-only; load it with a real dynamic import from CommonJS. */
const dynamicImport = new Function("m", "return import(m)") as (m: string) => Promise<any>;

class LocalTransformerEmbedder implements Embedder {
  readonly id: string;
  readonly dimension = 384; // all-MiniLM-L6-v2; verified against the first batch at runtime
  private extractor: any | null = null;
  private loading: Promise<any> | null = null;

  constructor(private readonly model: string) {
    this.id = `local_${slug(model)}`;
  }

  private async load() {
    if (this.extractor) return this.extractor;
    if (!this.loading) {
      this.loading = (async () => {
        try {
          const { pipeline } = await dynamicImport("@huggingface/transformers");
          logger.info(`Loading embedding model ${this.model} (first run downloads it)`);
          this.extractor = await pipeline("feature-extraction", this.model);
          return this.extractor;
        } catch (e) {
          this.loading = null;
          logger.error("Embedding model failed to load", e);
          throw AppError.unavailable(
            "The embedding model could not be loaded. Check internet access for the first model download.",
            "EMBEDDING_UNAVAILABLE"
          );
        }
      })();
    }
    return this.loading;
  }

  async embed(texts: string[]): Promise<number[][]> {
    const extractor = await this.load();
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += env.embedding.batchSize) {
      const batch = texts.slice(i, i + env.embedding.batchSize);
      const tensor = await extractor(batch, { pooling: "mean", normalize: true });
      const rows: number[][] = tensor.tolist();
      for (const row of rows) {
        if (row.length !== this.dimension) {
          throw new Error(`Embedding dimension ${row.length} does not match expected ${this.dimension}`);
        }
        out.push(row);
      }
    }
    return out;
  }
}

// ------------------------------------------------------------------ offline hashing embedder

const fnv1a = (str: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

const STOPWORDS = new Set(
  ("a an the and or but if of to in on at by for with from as is are was were be been being it its this that these those " +
    "do does did done can could should would will shall may might must what which who whom whose when where why how " +
    "about into over under than then there here so such not no nor too very also just i you he she we they me my your our " +
    "their them his her tell please explain describe give").split(/\s+/)
);

/** Very light suffix stripping so "indexes"/"indexing"/"index" share a feature. */
const stem = (w: string): string => {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("es")) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
};

/**
 * Deterministic feature-hashing embedder (stop-words removed, light stemming, unigrams + bigrams,
 * L2-normalised). It captures lexical overlap only, NOT semantics. It exists so the pipeline can run
 * fully offline (CI, demos, tests); use EMBEDDING_PROVIDER=local for real semantic search.
 */
class HashEmbedder implements Embedder {
  readonly id = "hash_384";
  readonly dimension = 384;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vec = new Array<number>(this.dimension).fill(0);
      const words = (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
        .filter((w) => !STOPWORDS.has(w))
        .map(stem);
      const feats = [...words, ...words.slice(1).map((w, i) => `${words[i]}_${w}`)];
      for (const f of feats) {
        const h = fnv1a(f);
        vec[h % this.dimension] += h & 0x80000000 ? -1 : 1;
      }
      const norm = Math.sqrt(vec.reduce((a, b) => a + b * b, 0)) || 1;
      return vec.map((v) => v / norm);
    });
  }
}

let instance: Embedder | null = null;

export const getEmbedder = (): Embedder => {
  if (instance) return instance;
  if (env.embedding.provider === "hash") {
    logger.warn("EMBEDDING_PROVIDER=hash: lexical-only embeddings, not suitable for production semantic search");
    instance = new HashEmbedder();
  } else {
    instance = new LocalTransformerEmbedder(env.embedding.model);
  }
  return instance;
};
