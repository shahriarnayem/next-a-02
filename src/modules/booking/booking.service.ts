import { withTransaction } from "../../config/db";
import { AppError } from "../../utils/appError";
import * as eventRepository from "../event/event.repository";
import * as bookingRepository from "./booking.repository";
import { CreateBookingInput } from "./booking.validation";

export const createBooking = async (
  userId: number,
  input: CreateBookingInput
): Promise<bookingRepository.BookingRecord> => {
  return withTransaction(async (client) => {
    const event = await eventRepository.findEventByIdForUpdate(
      client,
      input.event_id
    );
    if (!event) {
      throw new AppError("Event not found", 404);
    }

    if (event.organizer_id === userId) {
      throw new AppError("Organizers cannot book tickets for their own events", 403);
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError("Cannot book tickets for an event that has already passed", 400);
    }

    if (event.available_seats < input.tickets_booked) {
      throw new AppError("Insufficient available seats for this event", 400);
    }

    const totalCents = Math.round(Number(event.price) * 100) * input.tickets_booked;
    const totalPrice = (totalCents / 100).toFixed(2);

    await bookingRepository.adjustEventSeats(
      client,
      event.id,
      -input.tickets_booked
    );

    return bookingRepository.createBooking(client, {
      eventId: event.id,
      attendeeId: userId,
      ticketsBooked: input.tickets_booked,
      totalPrice,
    });
  });
};
