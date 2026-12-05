import { Request, Response } from "express";
import { currentUser } from "../middleware/authMiddleware";
import { getRecruiterDashboard, getAnalytics } from "../services/dashboardService";

export const getDashboard = async (req: Request, res: Response): Promise<void> => {
  res.json(await getRecruiterDashboard(currentUser(req).id));
};

export const analytics = async (req: Request, res: Response): Promise<void> => {
  res.json(await getAnalytics(currentUser(req).id));
};
