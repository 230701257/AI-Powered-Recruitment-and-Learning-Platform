import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware";
import { health } from "../controllers/aiController";

const router = Router();

router.get("/health", authenticate, health);

export default router;
