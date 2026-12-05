import fs from "fs";
import path from "path";
import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { AppError } from "../utils/AppError";

export interface ExtractedPage {
  /** 1-based page number for PDFs; null for formats without pages (TXT/DOCX). */
  page: number | null;
  text: string;
}

export interface ExtractedDocument {
  pages: ExtractedPage[];
  pageCount: number | null;
  text: string;
}

const normalize = (s: string): string =>
  s
    .replace(/\r\n?/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const extractPdf = async (filePath: string): Promise<ExtractedDocument> => {
  const data = new Uint8Array(fs.readFileSync(filePath));
  const parser = new PDFParse({ data });
  try {
    const result = await parser.getText();
    const pages: ExtractedPage[] = result.pages
      .map((p: { num: number; text: string }) => ({ page: p.num, text: normalize(p.text) }))
      .filter((p: ExtractedPage) => p.text.length > 0);
    return { pages, pageCount: result.total, text: pages.map((p) => p.text).join("\n\n") };
  } catch {
    throw AppError.badRequest("The PDF could not be read. It may be corrupted or password protected.", "MALFORMED_FILE");
  } finally {
    await parser.destroy().catch(() => undefined);
  }
};

const extractDocx = async (filePath: string): Promise<ExtractedDocument> => {
  try {
    const { value } = await mammoth.extractRawText({ path: filePath });
    const text = normalize(value);
    return { pages: text ? [{ page: null, text }] : [], pageCount: null, text };
  } catch {
    throw AppError.badRequest("The DOCX file could not be read. It may be corrupted.", "MALFORMED_FILE");
  }
};

const extractTxt = async (filePath: string): Promise<ExtractedDocument> => {
  const text = normalize(fs.readFileSync(filePath, "utf8"));
  return { pages: text ? [{ page: null, text }] : [], pageCount: null, text };
};

/** Extracts text from a PDF, DOCX or TXT file on disk. Throws AppError(400) for unreadable files. */
export const extractDocumentText = async (filePath: string, originalName: string): Promise<ExtractedDocument> => {
  const ext = path.extname(originalName).toLowerCase();
  switch (ext) {
    case ".pdf":
      return extractPdf(filePath);
    case ".docx":
      return extractDocx(filePath);
    case ".txt":
      return extractTxt(filePath);
    default:
      throw AppError.badRequest("Unsupported file type", "UNSUPPORTED_FILE");
  }
};
