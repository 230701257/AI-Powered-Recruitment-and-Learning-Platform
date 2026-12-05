import { Request, Response } from "express";
import { registerUser, loginUser } from "../services/authService";

export const register = async (req: Request, res: Response): Promise<void> => {
  const { name, email, password, role, companyName } = req.body;
  res.status(201).json(await registerUser(name, email, password, role, companyName));
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const { email, password } = req.body;
  res.status(200).json(await loginUser(email, password));
};
