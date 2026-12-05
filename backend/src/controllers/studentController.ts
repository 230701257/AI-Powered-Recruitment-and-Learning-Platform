import fs from "fs";
import { Request, Response } from "express";
import { currentUser } from "../middleware/authMiddleware";
import { AppError } from "../utils/AppError";
import { resolveUploadPath } from "../middleware/uploadMiddleware";
import {
  createStudentProfile,
  getStudentProfile,
  upsertStudentProfile,
  getReports,
} from "../services/studentService";
import { getResumeRecord, getResumeFilePath, processResumeUpload } from "../services/resumeService";

export const createProfile = async (req: Request, res: Response): Promise<void> => {
  const { skills, experienceYears } = req.body;
  res.status(201).json(await createStudentProfile(currentUser(req).id, skills, experienceYears));
};

export const getProfile = async (req: Request, res: Response): Promise<void> => {
  res.json(await getStudentProfile(currentUser(req).id));
};

export const updateProfile = async (req: Request, res: Response): Promise<void> => {
  const { skills, experienceYears } = req.body;
  res.json(await upsertStudentProfile(currentUser(req).id, skills, experienceYears));
};

export const uploadResume = async (req: Request, res: Response): Promise<void> => {
  if (!req.file) throw AppError.badRequest("Resume file is required (field name: resume)", "VALIDATION_ERROR");
  res.json(await processResumeUpload(currentUser(req).id, req.file));
};

export const getResume = async (req: Request, res: Response): Promise<void> => {
  res.json(await getResumeRecord(currentUser(req).id));
};

export const downloadResume = async (req: Request, res: Response): Promise<void> => {
  const { path: filePath, name } = await getResumeFilePath(currentUser(req).id);
  // older uploads were stored in the flat uploads/ folder
  const legacy = resolveUploadPath("", filePath.split(/[\\/]/).pop() ?? "");
  const target = fs.existsSync(filePath) ? filePath : legacy;
  if (!fs.existsSync(target)) throw AppError.notFound("Resume file not found");
  res.download(target, name);
};

export const getMyReports = async (req: Request, res: Response): Promise<void> => {
  res.json(await getReports(currentUser(req).id));
};
