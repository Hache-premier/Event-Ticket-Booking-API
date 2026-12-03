import { Router } from "express";
import {
  cancelBookingController,
  createBookingController,
  getBookingController,
  getEventBookingsController,
} from "../controllers/bookings.controller.js";

export const eventBookingsRouter = Router();
export const bookingsRouter = Router();

eventBookingsRouter.post("/:id/bookings", createBookingController);
eventBookingsRouter.get("/:id/bookings", getEventBookingsController);

bookingsRouter.get("/:id", getBookingController);
bookingsRouter.post("/:id/cancel", cancelBookingController);
