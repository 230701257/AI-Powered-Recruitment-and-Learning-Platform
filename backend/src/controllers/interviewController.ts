import { Request, Response } from "express";
import { currentUser } from "../middleware/authMiddleware";
import { parseId } from "../middleware/validate";
import {
  startInterview,
  getInterviewById,
  getCurrentInterviewState,
  listMyInterviews,
  submitAnswer,
  endInterview,
} from "../services/interviewService";
import { getOrCreateReport } from "../services/reportService";

export const createInterviewSession = async (req: Request, res: Response): Promise<void> => {
  const user = currentUser(req);
  const b = req.body;
  const result = await startInterview(user.id, {
    roleName: b.roleName,
    requiredSkills: b.skills,
    optionalSkills: b.optionalSkills,
    jobDescription: b.jobDescription,
    experienceLevel: b.experienceLevel,
    difficulty: b.difficulty,
    totalQuestions: b.totalQuestions,
    durationMinutes: b.durationMinutes,
  });
  res.status(201).json(result);
};

export const getMyInterviews = async (req: Request, res: Response): Promise<void> => {
  res.json(await listMyInterviews(currentUser(req).id));
};

export const getInterview = async (req: Request, res: Response): Promise<void> => {
  res.json(await getInterviewById(parseId(req.params.id), currentUser(req)));
};

export const getCurrentInterview = async (req: Request, res: Response): Promise<void> => {
  res.json(await getCurrentInterviewState(parseId(req.params.id), currentUser(req)));
};

export const submitInterviewAnswer = async (req: Request, res: Response): Promise<void> => {
  const { questionId, answer } = req.body;
  res.json(await submitAnswer(currentUser(req), parseId(req.params.id), questionId, answer));
};

export const endInterviewSession = async (req: Request, res: Response): Promise<void> => {
  res.json(await endInterview(currentUser(req), parseId(req.params.id)));
};

export const getInterviewReport = async (req: Request, res: Response): Promise<void> => {
  res.json(await getOrCreateReport(parseId(req.params.id), currentUser(req)));
};
