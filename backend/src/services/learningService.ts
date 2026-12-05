import fs from "fs";
import pool from "../config/db";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";
import { parseJsonColumn } from "../utils/json";
import { extractDocumentText } from "./documentText";
import { chunkPages } from "./rag/chunker";
import { getEmbedder } from "./rag/embeddings";
import { addChunks, deleteDocumentVectors } from "./rag/vectorStore";
import { removeFileQuietly, resolveUploadPath, verifyMagicBytes } from "../middleware/uploadMiddleware";

const mapDoc = (d: any) => ({
  id: d.id,
  name: d.original_name,
  mimeType: d.mime_type,
  sizeBytes: d.size_bytes,
  status: d.status as "processing" | "ready" | "failed",
  error: d.error_message ?? null,
  pageCount: d.page_count,
  chunkCount: d.chunk_count,
  createdAt: d.created_at,
});

// ------------------------------------------------------------------ documents

export const listDocuments = async (userId: number) => {
  const [rows]: any = await pool.query(
    "SELECT * FROM learning_documents WHERE user_id = ? ORDER BY id DESC",
    [userId]
  );
  return rows.map(mapDoc);
};

export const getDocument = async (userId: number, documentId: number) => {
  const [rows]: any = await pool.query(
    "SELECT * FROM learning_documents WHERE id = ? AND user_id = ?",
    [documentId, userId]
  );
  if (rows.length === 0) throw AppError.notFound("Document not found");
  return mapDoc(rows[0]);
};

/** Validates magic bytes, records the document and starts ingestion in the background. */
export const registerDocument = async (userId: number, file: Express.Multer.File) => {
  try {
    verifyMagicBytes(file.path, file.originalname);
  } catch (e) {
    removeFileQuietly(file.path);
    throw e;
  }

  const [result]: any = await pool.query(
    `INSERT INTO learning_documents (user_id, original_name, stored_name, mime_type, size_bytes, status)
     VALUES (?, ?, ?, ?, ?, 'processing')`,
    [userId, file.originalname.slice(0, 255), file.filename, file.mimetype, file.size]
  );
  const documentId: number = result.insertId;

  // fire-and-forget: the client polls GET /documents for status
  void ingestDocument(userId, documentId, file.path, file.originalname);

  return getDocument(userId, documentId);
};

const failDocument = async (userId: number, documentId: number, message: string) => {
  try {
    await deleteDocumentVectors(userId, documentId); // never leave partial vectors behind
  } catch (e) {
    logger.warn(`Could not clean vectors for failed document ${documentId}`, e);
  }
  await pool.query(
    "UPDATE learning_documents SET status = 'failed', error_message = ?, chunk_count = NULL WHERE id = ?",
    [message.slice(0, 480), documentId]
  );
};

/** extract text -> chunk -> embed -> store in ChromaDB, updating status along the way. */
export const ingestDocument = async (
  userId: number,
  documentId: number,
  filePath: string,
  originalName: string
): Promise<void> => {
  try {
    const doc = await extractDocumentText(filePath, originalName);
    if (doc.text.length < 30) {
      throw AppError.badRequest(
        "No readable text found. Scanned/image-only documents are not supported.",
        "EMPTY_DOCUMENT"
      );
    }

    const chunks = chunkPages(doc.pages, {
      chunkSize: env.rag.chunkSize,
      chunkOverlap: env.rag.chunkOverlap,
    });
    if (chunks.length === 0) throw AppError.badRequest("The document produced no text chunks", "EMPTY_DOCUMENT");

    const embedder = getEmbedder();
    const embeddings = await embedder.embed(chunks.map((c) => c.text));

    // re-ingest safety: remove anything previously stored under this id before adding
    await deleteDocumentVectors(userId, documentId);
    await addChunks(userId, documentId, originalName, chunks, embeddings);

    await pool.query(
      `UPDATE learning_documents
       SET status = 'ready', error_message = NULL, page_count = ?, chunk_count = ?, embedding_model = ?
       WHERE id = ?`,
      [doc.pageCount, chunks.length, embedder.id, documentId]
    );
    logger.info(`Document ${documentId} ingested: ${chunks.length} chunks`);
  } catch (e: any) {
    const message =
      e instanceof AppError && e.status < 500
        ? e.message
        : e instanceof AppError
          ? e.message
          : "Processing failed unexpectedly. Please try again.";
    if (!(e instanceof AppError)) logger.error(`Ingestion failed for document ${documentId}`, e);
    await failDocument(userId, documentId, message).catch((err) =>
      logger.error(`Could not mark document ${documentId} failed`, err)
    );
  }
};

export const retryDocument = async (userId: number, documentId: number) => {
  const [rows]: any = await pool.query(
    "SELECT * FROM learning_documents WHERE id = ? AND user_id = ?",
    [documentId, userId]
  );
  const d = rows[0];
  if (!d) throw AppError.notFound("Document not found");
  if (d.status === "processing") throw AppError.conflict("Document is already being processed");
  const filePath = resolveUploadPath("documents", d.stored_name);
  if (!fs.existsSync(filePath)) throw AppError.conflict("The original file is no longer available; please upload again");

  await pool.query("UPDATE learning_documents SET status = 'processing', error_message = NULL WHERE id = ?", [documentId]);
  void ingestDocument(userId, documentId, filePath, d.original_name);
  return getDocument(userId, documentId);
};

export const deleteDocument = async (userId: number, documentId: number) => {
  const [rows]: any = await pool.query(
    "SELECT stored_name FROM learning_documents WHERE id = ? AND user_id = ?",
    [documentId, userId]
  );
  if (rows.length === 0) throw AppError.notFound("Document not found");

  // vectors first: if ChromaDB is down we keep the row so the user can retry
  await deleteDocumentVectors(userId, documentId);
  await pool.query("DELETE FROM learning_documents WHERE id = ? AND user_id = ?", [documentId, userId]);
  removeFileQuietly(resolveUploadPath("documents", rows[0].stored_name));
  return { message: "Document deleted" };
};

/** Documents stuck in 'processing' after a crash/restart can never finish; mark them failed. */
export const recoverInterruptedIngestions = async (): Promise<void> => {
  const [res]: any = await pool.query(
    `UPDATE learning_documents
     SET status = 'failed', error_message = 'Processing was interrupted by a server restart. Use retry.'
     WHERE status = 'processing'`
  );
  if (res.affectedRows > 0) logger.warn(`Marked ${res.affectedRows} interrupted document(s) as failed`);
};

// ------------------------------------------------------------------ conversations

export const listConversations = async (userId: number) => {
  const [rows]: any = await pool.query(
    "SELECT id, title, created_at, updated_at FROM learning_conversations WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT 50",
    [userId]
  );
  return rows.map((r: any) => ({ id: r.id, title: r.title, createdAt: r.created_at, updatedAt: r.updated_at }));
};

export const getConversationMessages = async (userId: number, conversationId: number) => {
  const [conv]: any = await pool.query(
    "SELECT id, title FROM learning_conversations WHERE id = ? AND user_id = ?",
    [conversationId, userId]
  );
  if (conv.length === 0) throw AppError.notFound("Conversation not found");
  const [rows]: any = await pool.query(
    "SELECT id, role, content, sources, created_at FROM learning_messages WHERE conversation_id = ? ORDER BY id ASC",
    [conversationId]
  );
  return {
    id: conv[0].id,
    title: conv[0].title,
    messages: rows.map((m: any) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      sources: parseJsonColumn<unknown[]>(m.sources) ?? [],
      createdAt: m.created_at,
    })),
  };
};

export const deleteConversation = async (userId: number, conversationId: number) => {
  const [res]: any = await pool.query("DELETE FROM learning_conversations WHERE id = ? AND user_id = ?", [
    conversationId,
    userId,
  ]);
  if (res.affectedRows === 0) throw AppError.notFound("Conversation not found");
  return { message: "Conversation deleted" };
};
