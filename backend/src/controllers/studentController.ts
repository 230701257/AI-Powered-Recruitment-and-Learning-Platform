import { Request, Response } from "express";
//import { createStudentProfile } from "../services/studentService";
import {
  createStudentProfile,
  getStudentProfile,
  updateStudentProfile,
  updateResumeUrl,
  getReports
} from "../services/studentService";

export const createProfile = async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user = (req as any).user;

    const {
      skills,
      experienceYears
    } = req.body;

    const result =
      await createStudentProfile(
        user.id,
        skills,
        experienceYears
      );

    res.status(201).json(result);

  } catch (error: any) {

    res.status(400).json({
      message: error.message
    });

  }
};

export const getProfile = async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user = (req as any).user;

    const profile =
      await getStudentProfile(user.id);

    res.status(200).json(profile);

  } catch (error: any) {

    res.status(404).json({
      message: error.message
    });

  }
};

export const updateProfile = async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user = (req as any).user;

    const {
      skills,
      experienceYears
    } = req.body;

    const result =
      await updateStudentProfile(
        user.id,
        skills,
        experienceYears
      );

    res.status(200).json(result);

  } catch (error: any) {

    res.status(400).json({
      message: error.message
    });

  }
};

export const uploadResume = async (
  req: Request,
  res: Response
): Promise<void>=> {

  try {

    const user =
      (req as any).user;

    const file =
      req.file;

    if (!file) {

      res.status(400).json({
        message:
          "Resume required"
      });

      return;
    }

    const result =
      await updateResumeUrl(
        user.id,
        file.path
      );

    res.status(200).json(result);

  } catch (error: any) {

    res.status(400).json({
      message:
        error.message
    });

  }
};

export const getMyReports =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const reports =
      await getReports(
        user.id
      );

    res.status(200).json(
      reports
    );

  } catch (error: any) {

    res.status(400).json({
      message:
        error.message
    });

  }

};