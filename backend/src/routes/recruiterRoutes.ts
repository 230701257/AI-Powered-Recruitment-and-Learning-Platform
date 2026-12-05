import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware";
import { authorize } from "../middleware/roleMiddleware";
import { validateBody } from "../middleware/validate";
import { recruiterProfileSchema } from "../schemas";
import { createProfile, getProfile } from "../controllers/recruiterController";

const router = Router();
router.use(authenticate, authorize("recruiter"));

router.post("/profile", validateBody(recruiterProfileSchema), createProfile);
router.get("/profile", getProfile);

export default router;
