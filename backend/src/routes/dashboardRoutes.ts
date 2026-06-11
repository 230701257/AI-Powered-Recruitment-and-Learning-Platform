import { Router }
from "express";
import { authorize }
from "../middleware/roleMiddleware";
import {
  authenticate
}
from "../middleware/authMiddleware";

import {
  getDashboard,
  analytics
}
from "../controllers/dashboardController";

const router = Router();

router.get(
  "/",
  authenticate,
  authorize("recruiter"),
  getDashboard
);

router.get(
  "/analytics",
  authenticate,
  authorize("recruiter"),
  analytics
);

export default router;