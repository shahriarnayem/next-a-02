import bcrypt from "bcrypt";
import { UserRole } from "../../types/auth.types";
import { AppError } from "../../utils/appError";
import { signToken } from "../../utils/jwt";
import * as authRepository from "./auth.repository";
import { LoginInput, SignupInput } from "./auth.validation";

const SALT_ROUNDS = 10;

interface LoginResult {
  token: string;
  user: {
    id: number;
    name: string;
    email: string;
    role: UserRole;
  };
}

export const signup = async (
  input: SignupInput
): Promise<authRepository.SafeUser> => {
  const existingUser = await authRepository.findUserByEmail(input.email);
  if (existingUser) {
    throw new AppError("Email is already registered", 409);
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    return await authRepository.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    });
  } catch (error) {
    const pgErr = error as { code?: string };
    if (pgErr?.code === "23505") {
      throw new AppError("Email is already registered", 409);
    }
    throw error;
  }
};

export const login = async (input: LoginInput): Promise<LoginResult> => {
  const user = await authRepository.findUserByEmail(input.email);
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.password);
  if (!isPasswordValid) {
    throw new AppError("Invalid email or password", 401);
  }

  const token = signToken({ id: user.id, role: user.role });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
};
