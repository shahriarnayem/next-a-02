import { z } from "zod";

export const createBookingSchema = z.object({
  event_id: z
    .number({ error: "Event ID is required" })
    .int("Event ID must be an integer")
    .gt(0, "Event ID must be greater than 0"),
  tickets_booked: z
    .number({ error: "Tickets booked is required" })
    .int("Tickets booked must be an integer")
    .gt(0, "Must be at least 1"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
