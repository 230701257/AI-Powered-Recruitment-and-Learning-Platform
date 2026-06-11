import { Router } from "express";
// import upload
// from "../middleware/uploadMiddleware";
import upload from "../middleware/uploadMiddleware";
import { authenticate }
from "../middleware/authMiddleware";
import {
  createProfile,
  getProfile,
  updateProfile,
  uploadResume,
  getMyReports
} from "../controllers/studentController";
import {
  authorize
}
from "../middleware/roleMiddleware";

const router = Router();

router.post(
  "/profile",
  authenticate,
  createProfile
);
router.get(
  "/profile",
  authenticate,
  getProfile
);

router.put(
  "/profile",
  authenticate,
  updateProfile
);

router.post(
  "/resume",
  authenticate,
  upload.single("resume"),
  uploadResume
);

router.get(
  "/reports",
  authenticate,
  authorize("student"),
  getMyReports
);
export default router;