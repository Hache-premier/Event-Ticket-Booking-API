import { z } from "zod";
import { createEventSchema } from "../schemas/events.schema.js";
import {
  createEvent,
  findEventById,
  findEvents,
} from "../repositories/events.repository.js";

export const createEventController = async (req, res, next) => {
  try {
    const validation = createEventSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        details: validation.error.issues,
      });
    }

    const event = await createEvent(validation.data);

    return res.status(201).json({
      message: "Event created successfully.",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

export const getEventController = async (req, res, next) => {
  try {
    const event = await findEventById(req.params.id);

    if (!event) {
      return res.status(404).json({
        error: "EVENT_NOT_FOUND",
        message: "Event not found.",
      });
    }

    return res.status(200).json({
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

export const getEventsController = async (req, res, next) => {
  try {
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

    let afterStartsAt = null;
    let afterId = null;

    if (req.query.after) {
      try {
        const cursor = JSON.parse(req.query.after);

        if (
          typeof cursor.starts_at !== "string" ||
          !z.iso.datetime({ offset: true }).safeParse(cursor.starts_at)
            .success ||
          typeof cursor.id !== "string" ||
          !/^[1-9]\d*$/.test(cursor.id)
        ) {
          throw new Error("Invalid cursor");
        }

        afterStartsAt = cursor.starts_at;
        afterId = cursor.id;
      } catch {
        return res.status(400).json({
          error: "INVALID_CURSOR",
          message: "The after parameter must contain a valid cursor.",
        });
      }
    }

    const events = await findEvents({
      afterStartsAt,
      afterId,
      limit: requestedLimit,
    });

    const lastEvent = events.at(-1);

    const nextCursor = lastEvent
      ? {
          starts_at: lastEvent.cursor_starts_at,
          id: lastEvent.id,
        }
      : null;

    const publicEvents = events.map(({ cursor_starts_at, ...event }) => {
      void cursor_starts_at;
      return event;
    });

    return res.status(200).json({
      data: publicEvents,
      pagination: {
        limit: requestedLimit,
        count: events.length,
        next_cursor: nextCursor,
      },
    });
  } catch (error) {
    next(error);
  }
};
