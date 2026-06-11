import { Router } from "express";

import {
  authenticate
} from "../middleware/authMiddleware";

import {
  authorize
} from "../middleware/roleMiddleware";

import {
  createInterviewTemplate,
  getAllTemplates,
  joinInterview
} from "../controllers/templateController";

const router = Router();

/*
  Recruiter Routes
*/

router.post(
  "/",
  authenticate,
  authorize("recruiter"),
  createInterviewTemplate
);

router.get(
  "/",
  authenticate,
  authorize("recruiter"),
  getAllTemplates
);

/*
  Student Routes
*/

router.post(
  "/join",
  authenticate,
  authorize("student"),
  joinInterview
);

export default router;