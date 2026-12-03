import { z } from "zod";

export const createBookingSchema = z.object({
  customer_id: z
    .number()
    .int()
    .positive()
    .refine(Number.isSafeInteger, "Customer ID must be a safe integer."),
  quantity: z.number().int().positive(),
});
