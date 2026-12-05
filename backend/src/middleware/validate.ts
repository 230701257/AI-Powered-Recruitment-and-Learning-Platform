import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { AppError } from "../utils/AppError";

export const formatZodError = (err: z.ZodError): string =>
  err.issues
    .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
    .join("; ");

/** Validates and replaces req.body with the parsed (trimmed/coerced) value. */
export const validateBody =
  <T extends z.ZodTypeAny>(schema: T) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      throw AppError.badRequest(formatZodError(result.error), "VALIDATION_ERROR");
    }
    req.body = result.data;
    next();
  };

export const parseId = (value: unknown, label = "id"): number => {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw AppError.badRequest(`Invalid ${label}`, "VALIDATION_ERROR");
  }
  return n;
};
