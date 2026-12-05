import { Request, Response } from "express";
import { currentUser } from "../middleware/authMiddleware";
import { parseId } from "../middleware/validate";
import { AppError } from "../utils/AppError";
import {
  listDocuments,
  getDocument,
  registerDocument,
  retryDocument,
  deleteDocument,
  listConversations,
  getConversationMessages,
  deleteConversation,
} from "../services/learningService";
import { askQuestion, parseAskInput } from "../services/rag/ragService";

export const getDocuments = async (req: Request, res: Response): Promise<void> => {
  res.json(await listDocuments(currentUser(req).id));
};

export const getDocumentById = async (req: Request, res: Response): Promise<void> => {
  res.json(await getDocument(currentUser(req).id, parseId(req.params.id)));
};

export const uploadDocument = async (req: Request, res: Response): Promise<void> => {
  if (!req.file) throw AppError.badRequest("A document file is required (field name: document)", "VALIDATION_ERROR");
  res.status(202).json(await registerDocument(currentUser(req).id, req.file));
};

export const retryDocumentIngestion = async (req: Request, res: Response): Promise<void> => {
  res.status(202).json(await retryDocument(currentUser(req).id, parseId(req.params.id)));
};

export const removeDocument = async (req: Request, res: Response): Promise<void> => {
  res.json(await deleteDocument(currentUser(req).id, parseId(req.params.id)));
};

export const chat = async (req: Request, res: Response): Promise<void> => {
  res.json(await askQuestion(currentUser(req).id, parseAskInput(req.body)));
};

export const getConversations = async (req: Request, res: Response): Promise<void> => {
  res.json(await listConversations(currentUser(req).id));
};

export const getConversation = async (req: Request, res: Response): Promise<void> => {
  res.json(await getConversationMessages(currentUser(req).id, parseId(req.params.id)));
};

export const removeConversation = async (req: Request, res: Response): Promise<void> => {
  res.json(await deleteConversation(currentUser(req).id, parseId(req.params.id)));
};
