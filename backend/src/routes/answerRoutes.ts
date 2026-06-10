import { Router }
from "express";

import {
  authenticate
}
from "../middleware/authMiddleware";

import {
  submitInterviewAnswer
}
from "../controllers/answerController";

const router = Router();

router.post(
  "/:id/answer",
  authenticate,
  submitInterviewAnswer
);

export default router;