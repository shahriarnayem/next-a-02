import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import * as bookingController from "./booking.controller";
import { createBookingSchema } from "./booking.validation";

const router = Router();

router.post(
  "/",
  authenticate,
  validate(createBookingSchema),
  bookingController.createBooking
);

router.get("/", authenticate, bookingController.getUserBookings);
router.patch("/:id/cancel", authenticate, bookingController.cancelBooking);

export default router;
