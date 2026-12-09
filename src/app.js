import express from "express";
import swaggerUi from "swagger-ui-express";
import fs from "node:fs";
import YAML from "yaml";

import eventsRouter from "./routes/events.routes.js";
import {
  bookingsRouter,
  eventBookingsRouter,
} from "./routes/bookings.routes.js";
import { BookingError } from "./services/bookings.service.js";
import { query } from "./db.js";

// Load and parse the OpenAPI specification.
const openApiDocument = YAML.parse(
  fs.readFileSync(new URL("../docs/openapi.yaml", import.meta.url), "utf8"),
);

const app = express();

// Parse incoming JSON request bodies.
app.use(express.json());

// Check API and database availability.
app.get("/health", async (req, res) => {
  try {
    await query("SELECT 1");

    return res.status(200).json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error("Health check failed:", error);

    return res.status(503).json({
      status: "error",
      database: "disconnected",
    });
  }
});

// Interactive API documentation.
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));

// Raw OpenAPI specification as JSON.
app.get("/openapi.json", (req, res) => {
  res.json(openApiDocument);
});

// Event routes.
app.use("/events", eventsRouter);

// Event booking routes.
app.use("/events", eventBookingsRouter);

// Booking routes.
app.use("/bookings", bookingsRouter);

// Handle unknown routes.
app.use((req, res) => {
  res.status(404).json({
    error: "ROUTE_NOT_FOUND",
    message: "The requested endpoint does not exist.",
  });
});

// Handle application errors.
app.use((error, req, res, next) => {
  void next;

  if (error instanceof BookingError) {
    return res.status(error.statusCode).json({
      error: error.code,
      message: error.message,
    });
  }

  console.error(error);

  return res.status(500).json({
    error: "INTERNAL_SERVER_ERROR",
    message: "An unexpected error occurred.",
  });
});

export default app;
