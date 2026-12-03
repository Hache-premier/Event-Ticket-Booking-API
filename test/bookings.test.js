import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { once } from "node:events";

import app from "../src/app.js";
import { pool } from "../src/db.js";

let server;
let baseUrl;
let customerId;

const createdEventIds = [];

before(async () => {
  // Start a temporary HTTP server.
  server = app.listen(0);

  await once(server, "listening");

  const address = server.address();

  baseUrl = `http://127.0.0.1:${address.port}`;

  // Create a customer specifically for these tests.
  const customer = await pool.query(
    `INSERT INTO customers (full_name, email)
     VALUES ($1, $2)
     RETURNING id`,
    [
      "Booking Test Customer",
      `booking-test-${Date.now()}-${Math.random()}@example.com`,
    ],
  );

  customerId = customer.rows[0].id;
});

// Create an event through the actual API.
const createTestEvent = async (overrides = {}) => {
  const event = {
    name: `Booking Test Event ${Date.now()}-${Math.random()}`,
    venue: "Booking Test Venue",
    starts_at: "2099-05-20T10:00:00+01:00",
    capacity: 10,
    ...overrides,
  };

  const response = await fetch(`${baseUrl}/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(event),
  });

  const body = await response.json();

  if (response.status === 201) {
    createdEventIds.push(body.data.id);
  }

  return { response, body };
};

// Send a booking request.
const postBooking = async (eventId, payload = {}) => {
  return fetch(`${baseUrl}/events/${eventId}/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      customer_id: Number(customerId),
      quantity: 2,
      ...payload,
    }),
  });
};

// Stop the server and remove only this suite's test records.
after(async () => {
  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    }

    if (customerId !== undefined) {
      await pool.query(
        `DELETE FROM bookings
         WHERE customer_id = $1
            OR event_id = ANY($2::bigint[])`,
        [customerId, createdEventIds],
      );

      await pool.query("DELETE FROM events WHERE id = ANY($1::bigint[])", [
        createdEventIds,
      ]);

      await pool.query("DELETE FROM customers WHERE id = $1", [customerId]);
    }
  } finally {
    await pool.end();
  }
});

// 1. Successful booking.
test("POST /events/:id/bookings creates a booking successfully", async () => {
  const { body: event } = await createTestEvent({
    capacity: 10,
  });

  const response = await postBooking(event.data.id, {
    quantity: 3,
  });

  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.data.event_id, event.data.id);
  assert.equal(body.data.customer_id, customerId);
  assert.equal(body.data.quantity, 3);
  assert.equal(body.data.status, "confirmed");
  assert.equal(response.headers.get("location"), `/bookings/${body.data.id}`);

  const updatedEvent = await fetch(`${baseUrl}/events/${event.data.id}`);
  const updatedBody = await updatedEvent.json();

  assert.equal(updatedBody.data.seats_remaining, 7);
});

// 2. Invalid booking data.
test("POST /events/:id/bookings rejects invalid booking data", async () => {
  const { body: event } = await createTestEvent();

  const response = await postBooking(event.data.id, {
    quantity: -2,
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "VALIDATION_ERROR");
});

// 3. Unknown customer.
test("POST /events/:id/bookings rejects an unknown customer", async () => {
  const { body: event } = await createTestEvent();

  const response = await postBooking(event.data.id, {
    customer_id: Number.MAX_SAFE_INTEGER,
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "CUSTOMER_NOT_FOUND");
});

// 4. Unknown event.
test("POST /events/:id/bookings returns 404 for an unknown event", async () => {
  const response = await postBooking("999999999999");

  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, "EVENT_NOT_FOUND");
});

// 5. Insufficient seats.
test("POST /events/:id/bookings rejects a booking when seats are insufficient", async () => {
  const { body: event } = await createTestEvent({
    capacity: 2,
  });

  const firstResponse = await postBooking(event.data.id, {
    quantity: 2,
  });

  assert.equal(firstResponse.status, 201);

  const secondResponse = await postBooking(event.data.id, {
    quantity: 1,
  });

  const body = await secondResponse.json();

  assert.equal(secondResponse.status, 409);
  assert.equal(body.error, "INSUFFICIENT_SEATS");
});

// 6. Cancelled event.
test("POST /events/:id/bookings rejects a cancelled event", async () => {
  const { body: event } = await createTestEvent();

  await pool.query("UPDATE events SET status = 'cancelled' WHERE id = $1", [
    event.data.id,
  ]);

  const response = await postBooking(event.data.id);

  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.error, "EVENT_CANCELLED");
});

// 7. Successful cancellation and seat restoration.
test("POST /bookings/:id/cancel cancels a booking and restores seats", async () => {
  const { body: event } = await createTestEvent({
    capacity: 5,
  });

  const bookingResponse = await postBooking(event.data.id, {
    quantity: 2,
  });

  const bookingBody = await bookingResponse.json();

  assert.equal(bookingResponse.status, 201);

  const cancelResponse = await fetch(
    `${baseUrl}/bookings/${bookingBody.data.id}/cancel`,
    {
      method: "POST",
    },
  );

  assert.equal(cancelResponse.status, 204);

  const updatedEventResponse = await fetch(
    `${baseUrl}/events/${event.data.id}`,
  );

  const updatedEventBody = await updatedEventResponse.json();

  assert.equal(updatedEventBody.data.seats_remaining, 5);
  assert.equal(updatedEventBody.data.status, "on_sale");

  const cancelledBooking = await pool.query(
    "SELECT status, cancelled_at FROM bookings WHERE id = $1",
    [bookingBody.data.id],
  );

  assert.equal(cancelledBooking.rows[0].status, "cancelled");
  assert.ok(cancelledBooking.rows[0].cancelled_at);
});

// 8. Duplicate cancellation.
test("POST /bookings/:id/cancel rejects duplicate cancellation", async () => {
  const { body: event } = await createTestEvent();

  const bookingResponse = await postBooking(event.data.id);
  const bookingBody = await bookingResponse.json();

  const cancelUrl = `${baseUrl}/bookings/${bookingBody.data.id}/cancel`;

  const firstResponse = await fetch(cancelUrl, {
    method: "POST",
  });

  const secondResponse = await fetch(cancelUrl, {
    method: "POST",
  });

  const body = await secondResponse.json();

  assert.equal(firstResponse.status, 204);
  assert.equal(secondResponse.status, 409);
  assert.equal(body.error, "BOOKING_ALREADY_CANCELLED");
});

// 9. Unknown booking.
test("POST /bookings/:id/cancel returns 404 for an unknown booking", async () => {
  const response = await fetch(`${baseUrl}/bookings/999999999999/cancel`, {
    method: "POST",
  });

  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, "BOOKING_NOT_FOUND");
});

// 10. Concurrent bookings must not oversell seats.
test("Concurrent bookings cannot reserve more seats than event capacity", async () => {
  const { body: event } = await createTestEvent({
    capacity: 5,
  });

  const responses = await Promise.all([
    postBooking(event.data.id, { quantity: 4 }),
    postBooking(event.data.id, { quantity: 4 }),
  ]);

  const statuses = responses.map((response) => response.status);

  assert.equal(statuses.filter((status) => status === 201).length, 1);
  assert.equal(statuses.filter((status) => status === 409).length, 1);

  const updatedEventResponse = await fetch(
    `${baseUrl}/events/${event.data.id}`,
  );

  const updatedEventBody = await updatedEventResponse.json();

  assert.equal(updatedEventBody.data.seats_remaining, 1);

  const bookings = await pool.query(
    "SELECT COUNT(*) FROM bookings WHERE event_id = $1",
    [event.data.id],
  );

  assert.equal(Number(bookings.rows[0].count), 1);
});

// 11. Retrieve an existing booking.
test("GET /bookings/:id retrieves an existing booking", async () => {
  const { body: event } = await createTestEvent();

  const bookingResponse = await postBooking(event.data.id, {
    quantity: 3,
  });

  const bookingBody = await bookingResponse.json();

  const response = await fetch(`${baseUrl}/bookings/${bookingBody.data.id}`);

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.id, bookingBody.data.id);
  assert.equal(body.data.event_id, event.data.id);
  assert.equal(body.data.customer_id, customerId);
  assert.equal(body.data.quantity, 3);
  assert.equal(body.data.status, "confirmed");
});

// 12. Unknown booking retrieval.
test("GET /bookings/:id returns 404 for an unknown booking", async () => {
  const response = await fetch(`${baseUrl}/bookings/999999999999`);

  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, "BOOKING_NOT_FOUND");
});

// 13. Invalid booking ID.
test("GET /bookings/:id rejects an invalid booking ID", async () => {
  const response = await fetch(`${baseUrl}/bookings/invalid`);

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "INVALID_BOOKING_ID");
});

// 14. Retrieve bookings belonging to an event.
test("GET /events/:id/bookings retrieves event bookings", async () => {
  const { body: event } = await createTestEvent();

  const firstResponse = await postBooking(event.data.id, {
    quantity: 2,
  });

  const firstBooking = await firstResponse.json();

  const secondResponse = await postBooking(event.data.id, {
    quantity: 3,
  });

  const secondBooking = await secondResponse.json();

  const response = await fetch(`${baseUrl}/events/${event.data.id}/bookings`);

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.length, 2);
  assert.equal(body.pagination.count, 2);

  const bookingIds = body.data.map((booking) => booking.id);

  assert.ok(bookingIds.includes(firstBooking.data.id));
  assert.ok(bookingIds.includes(secondBooking.data.id));

  assert.ok(body.data.every((booking) => booking.event_id === event.data.id));

  assert.ok(
    body.data.every((booking) => !Object.hasOwn(booking, "cursor_booked_at")),
  );
});

// 15. Unknown event booking list.
test("GET /events/:id/bookings returns 404 for an unknown event", async () => {
  const response = await fetch(`${baseUrl}/events/999999999999/bookings`);

  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, "EVENT_NOT_FOUND");
});

// 16. Invalid event ID.
test("GET /events/:id/bookings rejects an invalid event ID", async () => {
  const response = await fetch(`${baseUrl}/events/invalid/bookings`);

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "INVALID_EVENT_ID");
});

// 17. Invalid pagination limit.
test("GET /events/:id/bookings rejects an invalid limit", async () => {
  const { body: event } = await createTestEvent();

  const response = await fetch(
    `${baseUrl}/events/${event.data.id}/bookings?limit=101`,
  );

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "INVALID_LIMIT");
});

// 18. Invalid pagination cursor.
test("GET /events/:id/bookings rejects an invalid cursor", async () => {
  const { body: event } = await createTestEvent();

  const response = await fetch(
    `${baseUrl}/events/${event.data.id}/bookings?after=invalid`,
  );

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "INVALID_CURSOR");
});

// 19. Booking pagination.
test("GET /events/:id/bookings supports pagination", async () => {
  const { body: event } = await createTestEvent();

  const firstResponse = await postBooking(event.data.id, {
    quantity: 1,
  });

  const firstBooking = await firstResponse.json();

  const secondResponse = await postBooking(event.data.id, {
    quantity: 1,
  });

  const secondBooking = await secondResponse.json();

  const firstPageResponse = await fetch(
    `${baseUrl}/events/${event.data.id}/bookings?limit=1`,
  );

  const firstPage = await firstPageResponse.json();

  assert.equal(firstPageResponse.status, 200);
  assert.equal(firstPage.data.length, 1);
  assert.ok(firstPage.pagination.next_cursor);

  const cursor = encodeURIComponent(
    JSON.stringify(firstPage.pagination.next_cursor),
  );

  const secondPageResponse = await fetch(
    `${baseUrl}/events/${event.data.id}/bookings?limit=1&after=${cursor}`,
  );

  const secondPage = await secondPageResponse.json();

  assert.equal(secondPageResponse.status, 200);
  assert.equal(secondPage.data.length, 1);

  assert.notEqual(firstPage.data[0].id, secondPage.data[0].id);

  const returnedIds = [firstPage.data[0].id, secondPage.data[0].id];

  assert.ok(returnedIds.includes(firstBooking.data.id));
  assert.ok(returnedIds.includes(secondBooking.data.id));
});
