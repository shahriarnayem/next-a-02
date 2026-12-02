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

export const getUserBookings = async (
  userId: number
): Promise<bookingRepository.UserBookingView[]> => {
  return bookingRepository.findBookingsByAttendeeId(userId);
};

export const cancelBooking = async (
  bookingId: number,
  userId: number
): Promise<bookingRepository.BookingRecord> => {
  return withTransaction(async (client) => {
    const booking = await bookingRepository.findBookingByIdForUpdate(
      client,
      bookingId
    );
    if (!booking) {
      throw new AppError("Booking not found", 404);
    }

    if (booking.attendee_id !== userId) {
      throw new AppError("You do not have permission to cancel this booking", 403);
    }

    if (booking.status === "cancelled") {
      throw new AppError("Booking is already cancelled", 409);
    }

    const event = await eventRepository.findEventByIdForUpdate(
      client,
      booking.event_id
    );
    if (!event) {
      throw new AppError("Event not found", 404);
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(
        "Cannot cancel a booking for an event that has already passed",
        400
      );
    }

    const cancelledBooking = await bookingRepository.markBookingCancelled(
      client,
      booking.id
    );
    await bookingRepository.adjustEventSeats(
      client,
      booking.event_id,
      booking.tickets_booked
    );

    return cancelledBooking;
  });
};
