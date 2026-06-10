import { Request, Response } from "express";

// import {
//   createInterview
// }
// from "../services/interviewService";
import {
   startInterview,
  getInterviewById,
  getCurrentInterviewState
} from "../services/interviewService";
export const createInterviewSession =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const {
  roleName,
  skills
} = req.body;
    const result =
  await startInterview(
    user.id,
    roleName,
    skills
  );

    res.status(201).json(result);

  } catch (error: any) {

    res.status(400).json({
      message:
        error.message
    });

  }
};

export const getInterview = async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const interviewId =
      Number(req.params.id);

    const interview =
      await getInterviewById(
        interviewId
      );

    res.status(200).json(
      interview
    );

  } catch (error: any) {

    res.status(404).json({
      message: error.message
    });

  }
};

export const getCurrentInterview =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const interviewId =
      Number(req.params.id);

    const result =
      await getCurrentInterviewState(
        interviewId
      );

    res.status(200).json(
      result
    );

  } catch (error: any) {

    res.status(404).json({
      message:
        error.message
    });

  }

};