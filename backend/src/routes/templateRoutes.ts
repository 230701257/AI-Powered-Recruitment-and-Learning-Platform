import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware";
import { authorize } from "../middleware/roleMiddleware";
import { validateBody } from "../middleware/validate";
import { jdUpload } from "../middleware/uploadMiddleware";
import { templateSchema, joinSchema } from "../schemas";
import {
  createInterviewTemplate,
  getAllTemplates,
  getTemplateById,
  updateInterviewTemplate,
  deleteInterviewTemplate,
  joinInterview,
  extractJobDescription,
} from "../controllers/templateController";

const router = Router();
router.use(authenticate);

// Student: join an interview with a recruiter-provided code
router.post("/join", authorize("student"), validateBody(joinSchema), joinInterview);

// Recruiter: manage interview templates
router.post("/extract-jd", authorize("recruiter"), jdUpload.single("file"), extractJobDescription);
router.post("/", authorize("recruiter"), validateBody(templateSchema), createInterviewTemplate);
router.get("/", authorize("recruiter"), getAllTemplates);
router.get("/:id", authorize("recruiter"), getTemplateById);
router.put("/:id", authorize("recruiter"), validateBody(templateSchema), updateInterviewTemplate);
router.delete("/:id", authorize("recruiter"), deleteInterviewTemplate);

export default router;
