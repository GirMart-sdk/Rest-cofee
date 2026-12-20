import { Request, Response, NextFunction } from 'express'
import { ZodType, ZodError } from 'zod'

export const validate = (schema: ZodType) => (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    }) as { body?: unknown; query?: Request['query']; params?: Request['params'] }
    if (parsed.body !== undefined) req.body = parsed.body
    if (parsed.query !== undefined) req.query = parsed.query
    if (parsed.params !== undefined) req.params = parsed.params
    next()
  } catch (error) {
    if (error instanceof ZodError) {
      return res.status(400).json({ success: false, errors: error.issues })
    }
    return res.status(500).json({ success: false, error: 'Internal Server Error' })
  }
}
