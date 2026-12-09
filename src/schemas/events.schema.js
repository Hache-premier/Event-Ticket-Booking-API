import { z } from "zod";

export const createEventSchema = z.object({
  name: z.string().trim().min(1).max(150),

  venue: z.string().trim().min(1).max(150),

  starts_at: z.iso.datetime({ offset: true }),

  capacity: z.number().int().nonnegative(),
});
