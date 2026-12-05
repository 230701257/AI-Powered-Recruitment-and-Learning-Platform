import { Request, Response } from "express";
import { env } from "../config/env";
import { aiAvailable } from "../services/ai/groqClient";
import { chromaHealth, collectionName } from "../services/rag/vectorStore";
import { getEmbedder } from "../services/rag/embeddings";

/** Non-sensitive configuration/health snapshot. Never returns keys or secrets. */
export const health = async (_req: Request, res: Response): Promise<void> => {
  const chroma = await chromaHealth();
  res.json({
    groq: { configured: aiAvailable(), model: env.groq.model },
    chroma: { reachable: chroma, collection: chroma ? collectionName() : null },
    embeddings: { provider: env.embedding.provider, id: getEmbedder().id },
  });
};
