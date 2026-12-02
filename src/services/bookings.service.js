import { pool } from "../db.js";
import {
  cancelBookingRecord,
  createBooking,
  findBookingForUpdate,
  findEventForBooking,
  reserveEventSeats,
  restoreEventSeats,
} from "../repositories/bookings.repository.js";
import { findCustomerByIdWithClient } from "../repositories/customers.repository.js";

export class BookingError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.name = "BookingError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const createBookingService = async ({
  eventId,
  customerId,
  quantity,
}) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    // Step 1: Make sure the customer exists.
    const customer = await findCustomerByIdWithClient(client, customerId);

    if (!customer) {
      throw new BookingError("Customer not found.", 400, "CUSTOMER_NOT_FOUND");
    }

    // Step 2: Reserve the requested seats atomically.
    const event = await reserveEventSeats(client, eventId, quantity);

    if (!event) {
      const existingEvent = await findEventForBooking(client, eventId);

      if (!existingEvent) {
        throw new BookingError("Event not found.", 404, "EVENT_NOT_FOUND");
      }

      if (existingEvent.status === "cancelled") {
        throw new BookingError(
          "This event has been cancelled.",
          409,
          "EVENT_CANCELLED",
        );
      }

      throw new BookingError(
        "Not enough seats are available.",
        409,
        "INSUFFICIENT_SEATS",
      );
    }

    // Step 3: Create the booking record.
    const booking = await createBooking(client, {
      eventId,
      customerId,
      quantity,
    });

    // Step 4: Save both database changes together.
    await client.query("COMMIT");
    transactionStarted = false;

    return booking;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Booking transaction rollback failed:", rollbackError);
      }
    }

    throw error;
  } finally {
    client.release();
  }
};

// Cancel an existing booking and restore its seats.
export const cancelBookingService = async (bookingId) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    // Step 1: Find and lock the booking.
    const booking = await findBookingForUpdate(client, bookingId);

    if (!booking) {
      throw new BookingError("Booking not found.", 404, "BOOKING_NOT_FOUND");
    }

    // Step 2: Prevent duplicate cancellation.
    if (booking.status === "cancelled") {
      throw new BookingError(
        "This booking has already been cancelled.",
        409,
        "BOOKING_ALREADY_CANCELLED",
      );
    }

    // Step 3: Restore the event's available seats.
    const event = await restoreEventSeats(
      client,
      booking.event_id,
      booking.quantity,
    );

    if (!event) {
      throw new BookingError(
        "Could not restore event seats.",
        409,
        "SEAT_RESTORATION_FAILED",
      );
    }

    // Step 4: Mark the booking as cancelled.
    const cancelledBooking = await cancelBookingRecord(client, bookingId);

    if (!cancelledBooking) {
      throw new BookingError(
        "Could not cancel this booking.",
        409,
        "BOOKING_CANCELLATION_FAILED",
      );
    }

    // Step 5: Save both changes together.
    await client.query("COMMIT");
    transactionStarted = false;

    return cancelledBooking;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Cancellation transaction rollback failed:",
          rollbackError,
        );
      }
    }

    throw error;
  } finally {
    client.release();
  }
};
