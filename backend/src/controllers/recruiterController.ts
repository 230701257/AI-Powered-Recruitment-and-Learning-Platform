import { Request, Response } from "express";
import { currentUser } from "../middleware/authMiddleware";
import { createRecruiterProfile, getRecruiterProfile } from "../services/recruiterService";

export const createProfile = async (req: Request, res: Response): Promise<void> => {
  const { companyName, designation } = req.body;
  res.status(201).json(await createRecruiterProfile(currentUser(req).id, companyName, designation));
};

export const getProfile = async (req: Request, res: Response): Promise<void> => {
  res.json(await getRecruiterProfile(currentUser(req).id));
};
