import { Request, Response, NextFunction } from 'express'
import { jsonValue } from '../utils/money.js'

export function numericJson(_req: Request, res: Response, next: NextFunction) {
  const sendJson = res.json.bind(res)
  res.json = (body: unknown) => sendJson(jsonValue(body))
  next()
}
