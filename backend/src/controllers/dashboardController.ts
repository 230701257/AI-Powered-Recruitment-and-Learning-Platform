import {
  Request,
  Response
} from "express";

import {
  getRecruiterDashboard,
  getAnalytics
}
from "../services/dashboardService";

export const getDashboard =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const reports =
      await getRecruiterDashboard(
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

export const analytics =
async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const result =
      await getAnalytics(
        user.id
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