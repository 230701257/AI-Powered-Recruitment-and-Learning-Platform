import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import type { AuthUser } from "../types/express";

export const authenticate = (req: Request, _res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw AppError.unauthorized("Authentication token required");
  }

  try {
    const decoded = jwt.verify(header.slice(7), env.jwtSecret) as Partial<AuthUser>;
    if (
      typeof decoded.id !== "number" ||
      (decoded.role !== "student" && decoded.role !== "recruiter")
    ) {
      throw new Error("bad payload");
    }
    req.user = { id: decoded.id, email: String(decoded.email ?? ""), role: decoded.role };
    next();
  } catch {
    throw AppError.unauthorized("Invalid or expired token");
  }
};

/** Returns the authenticated user (set by `authenticate`). */
export const currentUser = (req: Request): AuthUser => {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
};
