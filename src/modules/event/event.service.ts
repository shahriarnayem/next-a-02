import { AppError } from "../../utils/appError";
import * as eventRepository from "./event.repository";
import { CreateEventInput } from "./event.validation";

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
