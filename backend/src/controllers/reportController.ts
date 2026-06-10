import {
  Request,
  Response
} from "express";

import {
  generateInterviewReport
}
from "../services/reportService";

export const getInterviewReport =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const interviewId =
      Number(req.params.id);

    const report =
      await generateInterviewReport(
        interviewId
      );

    res.status(200).json(
      report
    );

  } catch (error: any) {

    res.status(400).json({
      message:
        error.message
    });

  }

};