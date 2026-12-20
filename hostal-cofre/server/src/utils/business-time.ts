import { z } from 'zod'

// Colombia uses UTC-05:00 year-round. Never depend on the host's timezone.
export function businessDate(date = new Date()): string {
  return new Date(date.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T12:00:00Z`)
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, 'Invalid calendar date')

export function businessDayRange(date?: string) {
  const day = dateSchema.parse(date ?? businessDate())
  const start = new Date(`${day}T00:00:00-05:00`)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1)
  return { start, end, day }
}

export function businessHour(date: Date): number {
  return new Date(date.getTime() - 5 * 60 * 60 * 1000).getUTCHours()
}
