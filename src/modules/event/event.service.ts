import { withTransaction } from "../../config/db";
import { JwtUserPayload } from "../../types/auth.types";
import { AppError } from "../../utils/appError";
import * as eventRepository from "./event.repository";
import { CreateEventInput, UpdateEventInput } from "./event.validation";

export const createEvent = async (
  organizerId: number,
  input: CreateEventInput
): Promise<eventRepository.EventRecord> => {
  return eventRepository.createEvent(organizerId, input);
};

export const getAllEvents = async (
  search?: string
): Promise<eventRepository.EventRecord[]> => {
  return eventRepository.findAllEvents(search);
};

export const getEventById = async (
  id: number
): Promise<eventRepository.EventWithOrganizer> => {
  const event = await eventRepository.findEventByIdWithOrganizer(id);
  if (!event) {
    throw new AppError("Event not found", 404);
  }
  return event;
};

export const updateEvent = async (
  id: number,
  user: JwtUserPayload,
  input: UpdateEventInput
): Promise<eventRepository.EventRecord> => {
  return withTransaction(async (client) => {
    const event = await eventRepository.findEventByIdForUpdate(client, id);
    if (!event) {
      throw new AppError("Event not found", 404);
    }

    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw new AppError("You do not have permission to update this event", 403);
    }

    let nextAvailableSeats: number | undefined;
    if (input.total_seats !== undefined) {
      const sold = await eventRepository.getConfirmedTicketsCount(client, id);
      nextAvailableSeats = input.total_seats - sold;
      if (nextAvailableSeats < 0) {
        throw new AppError(
          "Total seats cannot be less than confirmed tickets already sold",
          400
        );
      }
    }

    return eventRepository.updateEventById(client, id, input, nextAvailableSeats);
  });
};

export const deleteEvent = async (
  id: number,
  user: JwtUserPayload
): Promise<void> => {
  await withTransaction(async (client) => {
    const event = await eventRepository.findEventByIdForUpdate(client, id);
    if (!event) {
      throw new AppError("Event not found", 404);
    }

    if (user.role !== "organizer" || event.organizer_id !== user.id) {
      throw new AppError("You do not have permission to delete this event", 403);
    }

    const hasConfirmed = await eventRepository.hasConfirmedBookings(client, id);
    if (hasConfirmed) {
      throw new AppError("Cannot delete event with confirmed bookings", 400);
    }

    await eventRepository.deleteEventById(client, id);
  });
};
