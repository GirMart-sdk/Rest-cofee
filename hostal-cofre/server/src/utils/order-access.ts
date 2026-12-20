import jwt from 'jsonwebtoken'
import { config } from '../config/index.js'
import { AuthRequest } from '../middleware/auth.js'

export function orderAccessToken(orderId: string): string {
  return jwt.sign({ purpose: 'order-access', orderId }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: '24h',
  })
}

export function canAccessOrder(
  req: AuthRequest,
  order: { id: string; userId: string | null },
): boolean {
  if (req.user?.role === 'admin' || (order.userId && req.user?.id === order.userId)) return true
  const token = req.get('X-Order-Token')
  if (!token) return false
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload
    return payload.purpose === 'order-access' && payload.orderId === order.id
  } catch {
    return false
  }
}
