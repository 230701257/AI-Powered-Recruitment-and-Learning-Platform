import { Router } from "express";

import { authenticate }
from "../middleware/authMiddleware";

import {
  createInterviewSession,
  getInterview,
  getCurrentInterview
}
from "../controllers/interviewController";

const router = Router();

router.post(
  "/",
  authenticate,
  createInterviewSession
);
router.get(
  "/:id",
  authenticate,
  getInterview
);
router.get(
  "/:id/current",
  authenticate,
  getCurrentInterview
);
export default router;