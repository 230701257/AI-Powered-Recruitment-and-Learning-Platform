import { Request, Response }
from "express";

import {
  submitAnswer
}
from "../services/answerService";

export const submitInterviewAnswer =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const interviewId =
      Number(req.params.id);

    const {
      questionId,
      answer
    } = req.body;

    const result =
      await submitAnswer(
        interviewId,
        questionId,
        user.id,
        answer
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