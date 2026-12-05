import { Request, Response } from "express";
import { currentUser } from "../middleware/authMiddleware";
import { parseId } from "../middleware/validate";
import { removeFileQuietly, verifyMagicBytes } from "../middleware/uploadMiddleware";
import { AppError } from "../utils/AppError";
import { extractDocumentText } from "../services/documentText";
import {
  createTemplate,
  getTemplates,
  getTemplate,
  updateTemplate,
  deleteTemplate,
  joinInterviewByCode,
} from "../services/templateService";

export const createInterviewTemplate = async (req: Request, res: Response): Promise<void> => {
  const b = req.body;
  const result = await createTemplate(currentUser(req).id, {
    title: b.title,
    roleName: b.roleName,
    skills: b.skills,
    optionalSkills: b.optionalSkills,
    jobDescription: b.jobDescription,
    experienceLevel: b.experienceLevel,
    difficulty: b.difficulty,
    durationMinutes: b.durationMinutes,
    totalQuestions: b.totalQuestions,
  });
  res.status(201).json(result);
};

export const getAllTemplates = async (req: Request, res: Response): Promise<void> => {
  res.json(await getTemplates(currentUser(req).id));
};

export const getTemplateById = async (req: Request, res: Response): Promise<void> => {
  res.json(await getTemplate(currentUser(req).id, parseId(req.params.id)));
};

export const updateInterviewTemplate = async (req: Request, res: Response): Promise<void> => {
  res.json(await updateTemplate(currentUser(req).id, parseId(req.params.id), req.body));
};

export const deleteInterviewTemplate = async (req: Request, res: Response): Promise<void> => {
  res.json(await deleteTemplate(currentUser(req).id, parseId(req.params.id)));
};

export const joinInterview = async (req: Request, res: Response): Promise<void> => {
  const result = await joinInterviewByCode(currentUser(req).id, req.body.interviewCode);
  res.status(result.resumed ? 200 : 201).json(result);
};

/** Extracts the text of an uploaded job description (PDF/DOCX/TXT) so the recruiter can review/edit it. */
export const extractJobDescription = async (req: Request, res: Response): Promise<void> => {
  const file = req.file;
  if (!file) throw AppError.badRequest("A file is required", "VALIDATION_ERROR");
  try {
    verifyMagicBytes(file.path, file.originalname);
    const doc = await extractDocumentText(file.path, file.originalname);
    if (doc.text.length < 20) throw AppError.badRequest("No readable text found in this file", "EMPTY_DOCUMENT");
    res.json({ text: doc.text.slice(0, 8000), truncated: doc.text.length > 8000 });
  } finally {
    removeFileQuietly(file.path);
  }
};
