import { Router }
from "express";

import {
  authenticate
}
from "../middleware/authMiddleware";
import { authorize }
from "../middleware/roleMiddleware";
import {
  createProfile,
  getProfile
}
from "../controllers/recruiterController";

const router = Router();

router.post(
  "/profile",
  authenticate,
authorize("recruiter"),
  createProfile
);

router.get(
  "/profile",
  authenticate,
authorize("recruiter"),
  getProfile
);

export default router;