import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../middleware/authMiddleware";
import { validateBody } from "../middleware/validate";
import { createInterviewSchema, answerSchema } from "../schemas";
import { env } from "../config/env";
import {
  createInterviewSession,
  getMyInterviews,
  getInterview,
  getCurrentInterview,
  submitInterviewAnswer,
  endInterviewSession,
  getInterviewReport,
} from "../controllers/interviewController";

const router = Router();
router.use(authenticate);

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.aiRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down.", code: "RATE_LIMITED" },
});

router.get("/", getMyInterviews);
router.post("/", aiLimiter, validateBody(createInterviewSchema), createInterviewSession);
router.get("/:id", getInterview);
router.get("/:id/current", getCurrentInterview);
router.post("/:id/answer", aiLimiter, validateBody(answerSchema), submitInterviewAnswer);
router.post("/:id/end", endInterviewSession);
router.get("/:id/report", aiLimiter, getInterviewReport);

export default router;
