import cors from "cors";
import express, { Request, Response } from "express";
import type {} from "./types/express";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import authRoutes from "./modules/auth/auth.route";
import bookingRoutes from "./modules/booking/booking.route";
import eventRoutes from "./modules/event/event.route";
import { sendSuccess } from "./utils/response";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (_req: Request, res: Response) => {
  sendSuccess(res, 200, "EventHive API is running", null);
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
