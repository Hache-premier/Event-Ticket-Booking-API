import { z } from "zod";
import {
  cancelBookingService,
  createBookingService,
} from "../services/bookings.service.js";
import { createBookingSchema } from "../schemas/bookings.schema.js";

// PostgreSQL BIGINT IDs are kept as strings to avoid precision loss.
const idSchema = z.string().regex(/^[1-9]\d*$/);

export const createBookingController = async (req, res, next) => {
  try {
    const validation = createBookingSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        details: validation.error.issues,
      });
    }

    const eventId = idSchema.safeParse(req.params.id);

    if (!eventId.success) {
      return res.status(400).json({
        error: "INVALID_EVENT_ID",
        message: "Event ID must be a positive integer.",
      });
    }

    const booking = await createBookingService({
      eventId: eventId.data,
      customerId: validation.data.customer_id,
      quantity: validation.data.quantity,
    });

    return res.status(201).location(`/bookings/${booking.id}`).json({
      message: "Booking created successfully.",
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelBookingController = async (req, res, next) => {
  try {
    const bookingId = idSchema.safeParse(req.params.id);

    if (!bookingId.success) {
      return res.status(400).json({
        error: "INVALID_BOOKING_ID",
        message: "Booking ID must be a positive integer.",
      });
    }

    await cancelBookingService(bookingId.data);

    return res.status(204).send();
  } catch (error) {
    next(error);
  }
};
