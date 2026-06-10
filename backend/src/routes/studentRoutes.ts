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
  uploadResume
} from "../controllers/studentController";
// import {
//   createProfile
// }
///from "../controllers/studentController";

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
export default router;