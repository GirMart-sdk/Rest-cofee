import { z } from 'zod'

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .transform((value) => Math.min(100, value))
    .default(50),
})
