import { Router } from "express";
import { resumeUpload } from "../middleware/uploadMiddleware";
import { authenticate } from "../middleware/authMiddleware";
import { authorize } from "../middleware/roleMiddleware";
import { validateBody } from "../middleware/validate";
import { studentProfileSchema } from "../schemas";
import {
  createProfile,
  getProfile,
  updateProfile,
  uploadResume,
  getResume,
  downloadResume,
  getMyReports,
} from "../controllers/studentController";

const router = Router();
router.use(authenticate, authorize("student"));

router.post("/profile", validateBody(studentProfileSchema), createProfile);
router.get("/profile", getProfile);
router.put("/profile", validateBody(studentProfileSchema), updateProfile);

router.post("/resume", resumeUpload.single("resume"), uploadResume);
router.get("/resume", getResume);
router.get("/resume/file", downloadResume);

router.get("/reports", getMyReports);

export default router;
