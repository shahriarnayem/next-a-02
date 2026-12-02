import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import { JwtUserPayload } from "../types/auth.types";
import { AppError } from "./appError";

export const signToken = (payload: JwtUserPayload): string => {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.jwtSecret, options);
};

export const verifyToken = (token: string): JwtUserPayload => {
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (
      typeof decoded !== "object" ||
      decoded === null ||
      typeof decoded.id !== "number" ||
      (decoded.role !== "attendee" && decoded.role !== "organizer")
    ) {
      throw new AppError("Invalid or expired token", 401);
    }

    return {
      id: decoded.id,
      role: decoded.role,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError("Invalid or expired token", 401);
  }
};
