import { Request, Response } from "express";
import type {} from "../../types/express";
import { parseIdParam } from "../../middleware/validate.middleware";
import { sendSuccess } from "../../utils/response";
import * as eventService from "./event.service";

export const createEvent = async (
  req: Request,
  res: Response
): Promise<void> => {
  const event = await eventService.createEvent(req.user!.id, req.body);
  sendSuccess(res, 201, "Event created successfully", event);
};

export const getAllEvents = async (
  req: Request,
  res: Response
): Promise<void> => {
  const search =
    typeof req.query.search === "string" ? req.query.search : undefined;
  const events = await eventService.getAllEvents(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
};

export const getEventById = async (
  req: Request,
  res: Response
): Promise<void> => {
  const eventId = parseIdParam(req.params.id, "event ID");
  const event = await eventService.getEventById(eventId);
  sendSuccess(res, 200, "Event retrieved successfully", event);
};

export const updateEvent = async (
  req: Request,
  res: Response
): Promise<void> => {
  const eventId = parseIdParam(req.params.id, "event ID");
  const event = await eventService.updateEvent(eventId, req.user!, req.body);
  sendSuccess(res, 200, "Event updated successfully", event);
};

export const deleteEvent = async (
  req: Request,
  res: Response
): Promise<void> => {
  const eventId = parseIdParam(req.params.id, "event ID");
  await eventService.deleteEvent(eventId, req.user!);
  sendSuccess(res, 200, "Event deleted successfully", null);
};
