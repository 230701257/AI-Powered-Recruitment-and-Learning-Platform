import { Request, Response, NextFunction } from "express";
import multer from "multer";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";

export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` });
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler = (err: any, req: Request, res: Response, _next: NextFunction): void => {
  if (res.headersSent) return;

  if (err instanceof AppError) {
    res.status(err.status).json({ message: err.message, code: err.code });
    return;
  }

  if (err instanceof multer.MulterError) {
    const tooLarge = err.code === "LIMIT_FILE_SIZE";
    res.status(tooLarge ? 413 : 400).json({
      message: tooLarge ? "File is too large" : `Upload error: ${err.message}`,
      code: "UPLOAD_ERROR",
    });
    return;
  }

  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ message: "Malformed JSON body", code: "VALIDATION_ERROR" });
    return;
  }
  if (err?.type === "entity.too.large") {
    res.status(413).json({ message: "Request body too large", code: "VALIDATION_ERROR" });
    return;
  }

  // Unknown error: log details server-side, return a generic message.
  logger.error(`Unhandled error on ${req.method} ${req.path}`, err);
  res.status(500).json({ message: "Internal server error", code: "INTERNAL_ERROR" });
};
