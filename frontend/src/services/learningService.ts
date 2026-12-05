import api from "../api/api";
import type { ChatMessage, ConversationSummary, LearningDocument, SourceRef } from "../types";

export const listDocuments = async () => (await api.get<LearningDocument[]>("/learning/documents")).data;

export const uploadDocument = async (file: File) => {
  const form = new FormData();
  form.append("document", file);
  return (await api.post<LearningDocument>("/learning/documents", form)).data;
};

export const retryDocument = async (id: number) => (await api.post<LearningDocument>(`/learning/documents/${id}/retry`)).data;
export const deleteDocument = async (id: number) => (await api.delete(`/learning/documents/${id}`)).data;

export interface ChatResponse {
  conversationId: number;
  answer: string;
  grounded: boolean;
  sources: SourceRef[];
}

export const askQuestion = async (question: string, conversationId?: number, documentIds?: number[]) =>
  (await api.post<ChatResponse>("/learning/chat", { question, conversationId, documentIds })).data;

export const listConversations = async () => (await api.get<ConversationSummary[]>("/learning/conversations")).data;

export const getConversation = async (id: number) =>
  (await api.get<{ id: number; title: string; messages: ChatMessage[] }>(`/learning/conversations/${id}`)).data;

export const deleteConversation = async (id: number) => (await api.delete(`/learning/conversations/${id}`)).data;
