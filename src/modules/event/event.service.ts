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
