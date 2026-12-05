import { ChromaClient, Collection, Metadata, Where } from "chromadb";
import { env } from "../../config/env";
import { AppError } from "../../utils/AppError";
import { logger } from "../../utils/logger";
import { getEmbedder } from "./embeddings";

export interface StoredChunk {
  id: string;
  text: string;
  documentId: number;
  documentName: string;
  page: number | null;
  chunkIndex: number;
}

export interface RetrievedChunk extends StoredChunk {
  /** cosine similarity in [-1, 1]; higher is more relevant */
  similarity: number;
}

const parseUrl = (raw: string) => {
  const u = new URL(raw);
  const ssl = u.protocol === "https:";
  return { host: u.hostname, port: u.port ? Number(u.port) : ssl ? 443 : 80, ssl };
};

let client: ChromaClient | null = null;
let collectionPromise: Promise<Collection> | null = null;

const getClient = (): ChromaClient => {
  if (!client) client = new ChromaClient(parseUrl(env.chroma.url));
  return client;
};

/** Embeddings are always computed by us (see embeddings.ts); Chroma never embeds on its own. */
const externalEmbeddings = {
  name: "external-embeddings",
  generate: async (): Promise<number[][]> => {
    throw new Error("Embeddings must be supplied explicitly");
  },
  getConfig: () => ({}),
};

export const collectionName = (): string => `${env.chroma.collectionPrefix}_${getEmbedder().id}`.slice(0, 63);

const getCollection = (): Promise<Collection> => {
  if (!collectionPromise) {
    const embedder = getEmbedder();
    collectionPromise = getClient()
      .getOrCreateCollection({
        name: collectionName(),
        // separate collection per embedding model => consistent dimensions; cosine distance
        metadata: { "hnsw:space": "cosine", embedding_model: embedder.id, dimension: embedder.dimension },
        embeddingFunction: externalEmbeddings as any,
      })
      .catch((e) => {
        collectionPromise = null;
        logger.error("ChromaDB unavailable", e);
        throw AppError.unavailable(
          "The vector database (ChromaDB) is not reachable. Make sure it is running at " + env.chroma.url,
          "VECTOR_DB_UNAVAILABLE"
        );
      });
  }
  return collectionPromise;
};

const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AppError) throw e;
    collectionPromise = null; // force reconnect next time
    logger.error("ChromaDB operation failed", e);
    throw AppError.unavailable("The vector database request failed. Please try again.", "VECTOR_DB_UNAVAILABLE");
  }
};

export const chromaHealth = async (): Promise<boolean> => {
  try {
    await getClient().heartbeat();
    return true;
  } catch {
    return false;
  }
};

const BATCH = 100;

export const addChunks = async (
  userId: number,
  documentId: number,
  documentName: string,
  chunks: Array<{ text: string; page: number | null; chunkIndex: number }>,
  embeddings: number[][]
): Promise<void> => {
  if (chunks.length !== embeddings.length) throw new Error("chunk/embedding count mismatch");
  await wrap(async () => {
    const collection = await getCollection();
    for (let i = 0; i < chunks.length; i += BATCH) {
      const slice = chunks.slice(i, i + BATCH);
      await collection.upsert({
        ids: slice.map((c) => `doc${documentId}_c${c.chunkIndex}`),
        embeddings: embeddings.slice(i, i + BATCH),
        documents: slice.map((c) => c.text),
        metadatas: slice.map((c): Metadata => {
          const meta: Metadata = {
            user_id: userId,
            document_id: documentId,
            document_name: documentName,
            chunk_index: c.chunkIndex,
          };
          if (c.page !== null) meta.page = c.page; // Chroma metadata cannot hold null
          return meta;
        }),
      });
    }
  });
};

export const deleteDocumentVectors = async (userId: number, documentId: number): Promise<void> => {
  await wrap(async () => {
    const collection = await getCollection();
    await collection.delete({ where: { $and: [{ user_id: userId }, { document_id: documentId }] } as Where });
  });
};

export const countDocumentVectors = async (userId: number, documentId: number): Promise<number> =>
  wrap(async () => {
    const collection = await getCollection();
    const res = await collection.get({
      where: { $and: [{ user_id: userId }, { document_id: documentId }] } as Where,
      include: [],
    });
    return res.ids.length;
  });

/** Semantic search restricted to one user's chunks (and optionally a subset of their documents). */
export const queryChunks = async (
  userId: number,
  queryEmbedding: number[],
  opts: { documentIds?: number[]; topK: number }
): Promise<RetrievedChunk[]> => {
  const where: Where =
    opts.documentIds && opts.documentIds.length > 0
      ? ({ $and: [{ user_id: userId }, { document_id: { $in: opts.documentIds } }] } as Where)
      : ({ user_id: userId } as Where);

  return wrap(async () => {
    const collection = await getCollection();
    const res = await collection.query({
      queryEmbeddings: [queryEmbedding],
      nResults: opts.topK,
      where,
      include: ["documents", "metadatas", "distances"],
    });

    const ids = res.ids[0] ?? [];
    const out: RetrievedChunk[] = [];
    ids.forEach((id, i) => {
      const meta = (res.metadatas?.[0]?.[i] ?? {}) as Record<string, any>;
      const text = res.documents?.[0]?.[i];
      const distance = res.distances?.[0]?.[i];
      if (!text || typeof distance !== "number") return;
      // defence in depth: never return another user's chunk even if the filter were wrong
      if (Number(meta.user_id) !== userId) return;
      out.push({
        id,
        text,
        documentId: Number(meta.document_id),
        documentName: String(meta.document_name ?? "document"),
        page: meta.page === undefined ? null : Number(meta.page),
        chunkIndex: Number(meta.chunk_index ?? 0),
        similarity: 1 - distance, // cosine distance -> similarity
      });
    });
    return out;
  });
};
