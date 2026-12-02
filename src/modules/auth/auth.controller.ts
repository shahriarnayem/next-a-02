import { Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import * as authService from "./auth.service";

export const signup = async (req: Request, res: Response): Promise<void> => {
  const user = await authService.signup(req.body);
  sendSuccess(res, 201, "User registered successfully", user);
};

export const login = async (req: Request, res: Response): Promise<void> => {
  const result = await authService.login(req.body);
  sendSuccess(res, 200, "Login successful", result);
};
