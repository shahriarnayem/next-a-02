import { Request, Response } from "express";
import type {} from "../../types/express";
import { parseIdParam } from "../../middleware/validate.middleware";
import { sendSuccess } from "../../utils/response";
import * as bookingService from "./booking.service";

export const createBooking = async (
  req: Request,
  res: Response
): Promise<void> => {
  const booking = await bookingService.createBooking(req.user!.id, req.body);
  sendSuccess(res, 201, "Tickets booked successfully", booking);
};

export const getUserBookings = async (
  req: Request,
  res: Response
): Promise<void> => {
  const bookings = await bookingService.getUserBookings(req.user!.id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
};

export const cancelBooking = async (
  req: Request,
  res: Response
): Promise<void> => {
  const bookingId = parseIdParam(req.params.id, "booking ID");
  const booking = await bookingService.cancelBooking(bookingId, req.user!.id);
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
};
