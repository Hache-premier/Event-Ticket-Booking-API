import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { once } from "node:events";

import app from "../src/app.js";
import { pool } from "../src/db.js";

let server;
let baseUrl;

const createdEventIds = [];

before(async () => {
  server = app.listen(0);

  await once(server, "listening");

  const address = server.address();

  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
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

  if (createdEventIds.length > 0) {
    await pool.query("DELETE FROM events WHERE id = ANY($1::bigint[])", [
      createdEventIds,
    ]);
  }

  await pool.end();
});

const createTestEvent = async (overrides = {}) => {
  const event = {
    name: `Automated Test Event ${Date.now()}-${Math.random()}`,
    venue: "Test Venue",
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

test("POST /events creates an event successfully", async () => {
  const { response, body } = await createTestEvent();

  assert.equal(response.status, 201);
  assert.equal(body.data.name.startsWith("Automated Test Event"), true);
  assert.equal(body.data.capacity, 10);
  assert.equal(body.data.seats_remaining, 10);
  assert.equal(body.data.status, "on_sale");
});

test("POST /events rejects invalid event data", async () => {
  const { response, body } = await createTestEvent({
    capacity: -5,
  });

  assert.equal(response.status, 400);
  assert.equal(body.error, "VALIDATION_ERROR");
});

test("GET /events/:id retrieves an existing event", async () => {
  const { body: created } = await createTestEvent();

  const response = await fetch(`${baseUrl}/events/${created.data.id}`);

  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.id, created.data.id);
  assert.equal(body.data.name, created.data.name);
});

test("GET /events/:id returns 404 for a missing event", async () => {
  const response = await fetch(`${baseUrl}/events/999999999999`);

  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, "EVENT_NOT_FOUND");
});

test("GET /events supports pagination", async () => {
  await createTestEvent({
    starts_at: "2099-05-20T10:00:00+01:00",
  });

  await createTestEvent({
    starts_at: "2099-05-21T10:00:00+01:00",
  });

  const firstResponse = await fetch(`${baseUrl}/events?limit=1`);

  const firstPage = await firstResponse.json();

  assert.equal(firstResponse.status, 200);
  assert.equal(firstPage.data.length, 1);
  assert.ok(firstPage.pagination.next_cursor);

  const params = new URLSearchParams({
    limit: "1",
    after: JSON.stringify(firstPage.pagination.next_cursor),
  });

  const secondResponse = await fetch(`${baseUrl}/events?${params}`);

  const secondPage = await secondResponse.json();

  assert.equal(secondResponse.status, 200);
  assert.equal(secondPage.data.length, 1);

  assert.notEqual(firstPage.data[0].id, secondPage.data[0].id);
});

test("GET /events rejects an invalid limit", async () => {
  const response = await fetch(`${baseUrl}/events?limit=150`);

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "INVALID_LIMIT");
});

test("GET /events rejects an invalid cursor", async () => {
  const params = new URLSearchParams({
    after: "not-a-valid-cursor",
  });

  const response = await fetch(`${baseUrl}/events?${params}`);

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "INVALID_CURSOR");
});
