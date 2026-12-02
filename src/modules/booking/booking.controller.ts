import { Request, Response } from "express";
import { sendSuccess } from "../../utils/response";
import * as bookingService from "./booking.service";

export const createBooking = async (
  req: Request,
  res: Response
): Promise<void> => {
  const booking = await bookingService.createBooking(req.user!.id, req.body);
  sendSuccess(res, 201, "Tickets booked successfully", booking);
};
