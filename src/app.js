import express from "express";
import eventsRouter from "./routes/events.routes.js";

const app = express();

// Parse incoming JSON request bodies.
app.use(express.json());

// Event routes.
app.use("/events", eventsRouter);

// Handle unknown routes.
app.use((req, res) => {
  res.status(404).json({
    error: "ROUTE_NOT_FOUND",
    message: "The requested endpoint does not exist.",
  });
});

// Handle unexpected errors.
app.use((error, req, res, next) => {
  console.error(error);

  res.status(500).json({
    error: "INTERNAL_SERVER_ERROR",
    message: "An unexpected error occurred.",
  });
});

export default app;
