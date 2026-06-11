import {
  Request,
  Response
} from "express";

import {
  createTemplate,
  getTemplates,
  joinInterviewByCode
}
from "../services/templateService";

export const createInterviewTemplate =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const {
  title,
  roleName,
  skills,
  experienceLevel,
  totalQuestions
} = req.body;

    const result =
      await createTemplate(
  user.id,
  title,
  roleName,
  skills,
  experienceLevel,
  totalQuestions
);

    res.status(201).json(
      result
    );

  } catch (error: any) {

    res.status(400).json({
      message:
        error.message
    });

  }

};

export const getAllTemplates =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const templates =
      await getTemplates(
        user.id
      );

    res.status(200).json(
      templates
    );

  } catch (error: any) {

    res.status(400).json({
      message:
        error.message
    });

  }

};

export const joinInterview =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const {
      interviewCode
    } = req.body;

    const result =
      await joinInterviewByCode(
        user.id,
        interviewCode
      );

    res.status(200).json(
      result
    );

  } catch (error: any) {

    res.status(400).json({
      message:
        error.message
    });

  }

};