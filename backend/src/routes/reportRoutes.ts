import { Router }
from "express";

import {
  authenticate
}
from "../middleware/authMiddleware";

import {
  getInterviewReport
}
from "../controllers/reportController";

const router = Router();

router.get(
  "/:id/report",
  authenticate,
  getInterviewReport
);

export default router;