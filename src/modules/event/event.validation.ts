import { z } from "zod";

const dateSchema = z
  .string({ error: "Date is required" })
  .trim()
  .min(1, "Date cannot be empty")
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Invalid date format",
  });

export const createEventSchema = z.object({
  title: z
    .string({ error: "Title is required" })
    .trim()
    .min(1, "Title cannot be empty"),
  description: z
    .string({ error: "Description is required" })
    .trim()
    .min(1, "Description cannot be empty"),
  category: z
    .string({ error: "Category is required" })
    .trim()
    .min(1, "Category cannot be empty"),
  date: dateSchema,
  location: z
    .string({ error: "Location is required" })
    .trim()
    .min(1, "Location cannot be empty"),
  total_seats: z
    .number({ error: "Total seats is required" })
    .int("Total seats must be an integer")
    .gt(0, "Total seats must be greater than 0"),
  price: z
    .number({ error: "Price is required" })
    .finite("Price must be a valid number")
    .min(0, "Price must be 0 or greater"),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
