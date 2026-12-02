import { query } from "../../config/db";
import { UserRole } from "../../types/auth.types";

export interface UserRecord {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export type SafeUser = Omit<UserRecord, "password">;

interface CreateUserParams {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export const findUserByEmail = async (
  email: string
): Promise<UserRecord | null> => {
  const result = await query<UserRecord>(
    `SELECT id, name, email, password, role, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email]
  );
  return result.rows[0] ?? null;
};

export const createUser = async ({
  name,
  email,
  passwordHash,
  role,
}: CreateUserParams): Promise<SafeUser> => {
  const result = await query<SafeUser>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, passwordHash, role]
  );
  return result.rows[0];
};
