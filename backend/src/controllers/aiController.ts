import { Request, Response } from "express";
import { testGemini } from "../services/aiService";

export const testAI = async (
  req: Request,
  res: Response
): Promise<void> => {

  try {

    const result =
      await testGemini();

    res.status(200).json({
      response: result
    });

  } catch (error: any) {

    res.status(500).json({
      message: error.message
    });

  }
};