export type UserRole = "attendee" | "organizer";

export interface JwtUserPayload {
  id: number;
  role: UserRole;
}
