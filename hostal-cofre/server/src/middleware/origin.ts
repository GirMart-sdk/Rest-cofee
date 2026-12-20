import { Request, Response, NextFunction } from 'express'
import { config } from '../config/index.js'

export function trustedOrigin(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || req.path === '/api/payments/webhook')
    return next()
  const origin = req.get('origin')
  const ownOrigin = `${req.protocol}://${req.get('host')}`
  const matches =
    !origin || origin === config.corsOrigin || (config.appMode === 'local' && origin === ownOrigin)
  if (!matches || req.get('sec-fetch-site') === 'cross-site')
    return res.status(403).json({ success: false, error: 'Request origin is not allowed' })
  next()
}
