import dotenv from "dotenv";
import path from "path";

dotenv.config();

const str = (key: string, fallback = ""): string =>
  (process.env[key] ?? fallback).trim();

const int = (key: string, fallback: number): number => {
  const raw = process.env[key];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
};

const bool = (key: string, fallback: boolean): boolean => {
  const raw = process.env[key];
  if (raw === undefined || raw.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
};

const backendRoot = path.resolve(__dirname, "../..");

export const env = {
  nodeEnv: str("NODE_ENV", "development"),
  port: int("PORT", 5000),
  corsOrigins: str("CORS_ORIGINS", "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),

  jwtSecret: str("JWT_SECRET"),
  jwtExpiresIn: str("JWT_EXPIRES_IN", "7d"),

  db: {
    host: str("DB_HOST", "127.0.0.1"),
    port: int("DB_PORT", 3306),
    user: str("DB_USER", "root"),
    password: process.env.DB_PASSWORD ?? "",
    database: str("DB_NAME", "ai_interview"),
    connectionLimit: int("DB_POOL_SIZE", 10),
  },
  runMigrationsOnStart: bool("RUN_MIGRATIONS_ON_START", true),

  groq: {
    apiKey: str("GROQ_API_KEY"),
    model: str("GROQ_MODEL", "llama-3.3-70b-versatile"),
    baseUrl: str("GROQ_BASE_URL", "https://api.groq.com/openai/v1"),
    timeoutMs: int("GROQ_TIMEOUT_MS", 30000),
    maxRetries: int("GROQ_MAX_RETRIES", 2),
  },

  chroma: {
    url: str("CHROMA_URL", "http://localhost:8000"),
    collectionPrefix: str("CHROMA_COLLECTION_PREFIX", "learning_chunks"),
  },

  embedding: {
    // "local" = sentence-transformers model run in-process (default)
    // "hash"  = deterministic offline hashing embedder (dev/test only)
    provider: str("EMBEDDING_PROVIDER", "local").toLowerCase(),
    model: str("EMBEDDING_MODEL", "Xenova/all-MiniLM-L6-v2"),
    batchSize: int("EMBEDDING_BATCH_SIZE", 16),
  },

  rag: {
    chunkSize: int("RAG_CHUNK_SIZE", 1000),
    chunkOverlap: int("RAG_CHUNK_OVERLAP", 150),
    topK: int("RAG_TOP_K", 5),
    // cosine-similarity cut-off below which a chunk is considered irrelevant. Default depends on the
    // embedder: MiniLM scores relevant passages ~0.3-0.6; the lexical hash embedder scores lower.
    minSimilarity: Number(
      process.env.RAG_MIN_SIMILARITY ??
        (str("EMBEDDING_PROVIDER", "local").toLowerCase() === "hash" ? 0.08 : 0.2)
    ),
  },

  uploads: {
    dir: path.resolve(backendRoot, str("UPLOAD_DIR", "uploads")),
    maxResumeMb: int("MAX_RESUME_MB", 5),
    maxDocumentMb: int("MAX_DOCUMENT_MB", 15),
  },

  authRateLimitMax: int("AUTH_RATE_LIMIT_MAX", 30),
  aiRateLimitMax: int("AI_RATE_LIMIT_MAX", 60),
};

export const isProd = env.nodeEnv === "production";

/** Fail fast on configuration that makes the server unusable or insecure. */
export const assertRequiredEnv = (): void => {
  const problems: string[] = [];
  if (env.jwtSecret.length < 16) {
    problems.push("JWT_SECRET must be set to a random string of at least 16 characters");
  }
  if (!process.env.DB_NAME) problems.push("DB_NAME is not set");
  if (problems.length > 0) {
    throw new Error(`Invalid configuration:\n - ${problems.join("\n - ")}`);
  }
};
