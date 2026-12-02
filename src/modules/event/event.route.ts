import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import * as eventController from "./event.controller";
import { createEventSchema } from "./event.validation";

const router = Router();

router.post(
  "/",
  authenticate,
  authorize("organizer"),
  validate(createEventSchema),
  eventController.createEvent
);

router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getEventById);

export default router;
