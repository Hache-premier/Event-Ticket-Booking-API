import { Router } from "express";
import {
  cancelBookingController,
  createBookingController,
} from "../controllers/bookings.controller.js";

export const eventBookingsRouter = Router();
export const bookingsRouter = Router();

eventBookingsRouter.post("/:id/bookings", createBookingController);

bookingsRouter.post("/:id/cancel", cancelBookingController);
