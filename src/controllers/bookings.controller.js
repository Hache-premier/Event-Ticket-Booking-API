import { z } from "zod";
import {
  cancelBookingService,
  createBookingService,
} from "../services/bookings.service.js";
import {
  findBookingById,
  findBookingsByEventId,
} from "../repositories/bookings.repository.js";
import { findEventById } from "../repositories/events.repository.js";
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

export const getBookingController = async (req, res, next) => {
  try {
    const bookingId = idSchema.safeParse(req.params.id);

    if (!bookingId.success) {
      return res.status(400).json({
        error: "INVALID_BOOKING_ID",
        message: "Booking ID must be a positive integer.",
      });
    }

    const booking = await findBookingById(bookingId.data);

    if (!booking) {
      return res.status(404).json({
        error: "BOOKING_NOT_FOUND",
        message: "Booking not found.",
      });
    }

    return res.status(200).json({
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

export const getEventBookingsController = async (req, res, next) => {
  try {
    const eventId = idSchema.safeParse(req.params.id);

    if (!eventId.success) {
      return res.status(400).json({
        error: "INVALID_EVENT_ID",
        message: "Event ID must be a positive integer.",
      });
    }

    const requestedLimit = Number(req.query.limit ?? 20);

    if (
      !Number.isInteger(requestedLimit) ||
      requestedLimit < 1 ||
      requestedLimit > 100
    ) {
      return res.status(400).json({
        error: "INVALID_LIMIT",
        message: "Limit must be an integer between 1 and 100.",
      });
    }

    const event = await findEventById(eventId.data);

    if (!event) {
      return res.status(404).json({
        error: "EVENT_NOT_FOUND",
        message: "Event not found.",
      });
    }

    let afterBookedAt = null;
    let afterId = null;

    if (req.query.after) {
      try {
        const cursor = JSON.parse(req.query.after);

        if (
          typeof cursor.booked_at !== "string" ||
          !z.iso.datetime({ offset: true }).safeParse(cursor.booked_at)
            .success ||
          typeof cursor.id !== "string" ||
          !idSchema.safeParse(cursor.id).success
        ) {
          throw new Error("Invalid cursor");
        }

        afterBookedAt = cursor.booked_at;
        afterId = cursor.id;
      } catch {
        return res.status(400).json({
          error: "INVALID_CURSOR",
          message: "The after parameter must contain a valid cursor.",
        });
      }
    }

    const bookings = await findBookingsByEventId(eventId.data, {
      afterBookedAt,
      afterId,
      limit: requestedLimit,
    });

    const lastBooking = bookings.at(-1);

    const nextCursor = lastBooking
      ? {
          booked_at: lastBooking.cursor_booked_at,
          id: lastBooking.id,
        }
      : null;

    const publicBookings = bookings.map(({ cursor_booked_at, ...booking }) => {
      void cursor_booked_at;
      return booking;
    });

    return res.status(200).json({
      data: publicBookings,
      pagination: {
        limit: requestedLimit,
        count: bookings.length,
        next_cursor: nextCursor,
      },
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
