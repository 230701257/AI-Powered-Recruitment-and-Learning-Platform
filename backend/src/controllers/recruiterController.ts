import {
  Request,
  Response
} from "express";

import {
  createRecruiterProfile,
  getRecruiterProfile
} from "../services/recruiterService";

export const createProfile = async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const {
      companyName,
      designation
    } = req.body;

    const result =
      await createRecruiterProfile(
        user.id,
        companyName,
        designation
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

export const getProfile = async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const user =
      (req as any).user;

    const profile =
      await getRecruiterProfile(
        user.id
      );

    res.status(200).json(
      profile
    );

  } catch (error: any) {

    res.status(404).json({
      message:
        error.message
    });

  }

};