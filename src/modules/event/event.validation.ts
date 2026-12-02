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

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(1, "Title cannot be empty").optional(),
    description: z
      .string()
      .trim()
      .min(1, "Description cannot be empty")
      .optional(),
    category: z.string().trim().min(1, "Category cannot be empty").optional(),
    date: dateSchema.optional(),
    location: z.string().trim().min(1, "Location cannot be empty").optional(),
    total_seats: z
      .number()
      .int("Total seats must be an integer")
      .gt(0, "Total seats must be greater than 0")
      .optional(),
    price: z
      .number()
      .finite("Price must be a valid number")
      .min(0, "Price must be 0 or greater")
      .optional(),
  })
  .refine((data) => Object.values(data).some((val) => val !== undefined), {
    message: "At least one updatable field is required",
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
