import { NextFunction, Request, Response } from "express";
import type {} from "../types/express";
import { UserRole } from "../types/auth.types";
import { AppError } from "../utils/appError";
import { verifyToken } from "../utils/jwt";

const extractToken = (authHeader: string | undefined): string => {
  if (!authHeader) {
    throw new AppError("Authentication token is required", 401);
  }

  const trimmed = authHeader.trim();
  if (!trimmed) {
    throw new AppError("Authentication token is required", 401);
  }

  const bearerMatch = /^Bearer\s+(.+)$/i.exec(trimmed);
  if (bearerMatch) {
    const token = bearerMatch[1].trim();
    if (!token || /\s/.test(token)) {
      throw new AppError("Invalid authorization header format", 401);
    }
    return token;
  }

  if (/\s/.test(trimmed)) {
    throw new AppError("Invalid authorization header format", 401);
  }

  return trimmed;
};

export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const token = extractToken(req.headers.authorization);
  req.user = verifyToken(token);
  next();
};

export const authorize =
  (...allowedRoles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError("Authentication required", 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError("You do not have permission to perform this action", 403));
      return;
    }

    next();
  };
