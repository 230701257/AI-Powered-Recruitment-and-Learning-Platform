import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../middleware/authMiddleware";
import { documentUpload } from "../middleware/uploadMiddleware";
import { env } from "../config/env";
import {
  getDocuments,
  getDocumentById,
  uploadDocument,
  retryDocumentIngestion,
  removeDocument,
  chat,
  getConversations,
  getConversation,
  removeConversation,
} from "../controllers/learningController";

const router = Router();
router.use(authenticate);

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.aiRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down.", code: "RATE_LIMITED" },
});

router.get("/documents", getDocuments);
router.post("/documents", aiLimiter, documentUpload.single("document"), uploadDocument);
router.get("/documents/:id", getDocumentById);
router.post("/documents/:id/retry", retryDocumentIngestion);
router.delete("/documents/:id", removeDocument);

router.post("/chat", aiLimiter, chat);
router.get("/conversations", getConversations);
router.get("/conversations/:id", getConversation);
router.delete("/conversations/:id", removeConversation);

export default router;
