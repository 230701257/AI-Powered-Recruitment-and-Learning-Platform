import multer, { FileFilterCallback } from "multer";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Request } from "express";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";

const MIME_BY_EXT: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  ".txt": ["text/plain"],
};

const ensureDir = (dir: string): string => {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};

const makeUploader = (subdir: string, allowedExt: string[], maxMb: number) => {
  const dest = ensureDir(path.join(env.uploads.dir, subdir));

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, dest),
    // never trust the client-supplied name: random name + validated extension
    filename: (_req, file, cb) =>
      cb(null, `${crypto.randomBytes(16).toString("hex")}${path.extname(file.originalname).toLowerCase()}`),
  });

  const fileFilter = (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedMimes = MIME_BY_EXT[ext];
    if (!allowedExt.includes(ext) || !allowedMimes) {
      return cb(AppError.badRequest(`Unsupported file type. Allowed: ${allowedExt.join(", ")}`, "UNSUPPORTED_FILE"));
    }
    // Browsers sometimes send application/octet-stream; content is verified by magic bytes below.
    if (!allowedMimes.includes(file.mimetype) && file.mimetype !== "application/octet-stream") {
      return cb(AppError.badRequest("File content type does not match its extension", "UNSUPPORTED_FILE"));
    }
    cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
  });
};

export const resumeUpload = makeUploader("resumes", [".pdf", ".docx"], env.uploads.maxResumeMb);
export const documentUpload = makeUploader("documents", [".pdf", ".docx", ".txt"], env.uploads.maxDocumentMb);
export const jdUpload = makeUploader("tmp", [".pdf", ".docx", ".txt"], env.uploads.maxResumeMb);

/** Verifies file signature (not just extension) after the file is on disk. */
export const verifyMagicBytes = (filePath: string, originalName: string): void => {
  const ext = path.extname(originalName).toLowerCase();
  const fd = fs.openSync(filePath, "r");
  const head = Buffer.alloc(8);
  fs.readSync(fd, head, 0, 8, 0);
  fs.closeSync(fd);

  if (ext === ".pdf" && head.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw AppError.badRequest("File is not a valid PDF", "MALFORMED_FILE");
  }
  if (ext === ".docx" && !(head[0] === 0x50 && head[1] === 0x4b)) {
    throw AppError.badRequest("File is not a valid DOCX document", "MALFORMED_FILE");
  }
};

export const removeFileQuietly = (filePath?: string | null): void => {
  if (!filePath) return;
  try {
    fs.unlinkSync(filePath);
  } catch {
    /* already gone */
  }
};

export const resolveUploadPath = (subdir: string, storedName: string): string =>
  path.join(env.uploads.dir, subdir, path.basename(storedName));
