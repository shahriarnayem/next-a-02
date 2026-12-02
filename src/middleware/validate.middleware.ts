import { NextFunction, Request, Response } from "express";
import { ZodType } from "zod";
import { AppError } from "../utils/appError";

type ValidationTarget = "body" | "query" | "params";

export const validate =
  (schema: ZodType, target: ValidationTarget = "body") =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const data = target === "body" && req.body === undefined ? {} : req[target];
    const result = schema.safeParse(data);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join(".") : target,
        message: issue.message,
      }));
      next(new AppError("Validation Error", 400, errors));
      return;
    }

    if (target === "body") {
      req.body = result.data;
    }

    next();
  };

export const parseIdParam = (rawId: unknown, resourceName = "ID"): number => {
  if (typeof rawId !== "string" || !/^\d+$/.test(rawId)) {
    throw new AppError(`Invalid ${resourceName}`, 400);
  }

  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(`Invalid ${resourceName}`, 400);
  }

  return parsed;
};
