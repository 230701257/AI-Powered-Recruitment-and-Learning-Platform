import { Router } from "express";
import { authenticate } from "../middleware/authMiddleware";
import { authorize } from "../middleware/roleMiddleware";
import { getDashboard, analytics } from "../controllers/dashboardController";

const router = Router();
router.use(authenticate, authorize("recruiter"));

router.get("/", getDashboard);
router.get("/analytics", analytics);

export default router;
