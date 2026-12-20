import { Router, Response } from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { config } from '../config/index.js'
import { authenticate, optionalAuth, requireAdmin, AuthRequest } from '../middleware/auth.js'
import { OrderService, lockShift } from '../services/order.service.js'
import { canAccessOrder } from '../utils/order-access.js'
import { cents } from '../utils/money.js'
import prisma from '../db.js'
import { logger } from '../utils/logger.js'
import { metrics } from '../utils/metrics.js'
import { eventBus } from '../utils/events.js'
import { makeLimiter } from '../utils/rateLimit.js'

const router = Router()
const checkoutLimiter = makeLimiter(20)

async function wompiTransaction(id: string) {
  const response = await fetch(`${config.wompi.baseUrl}/transactions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${config.wompi.publicKey}` },
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok)
    throw Object.assign(new Error('Payment provider is unavailable'), { statusCode: 503 })
  const body = await response.json()
  return z
    .object({
      id: z.string().min(1),
      reference: z.string().min(1),
      status: z.string(),
      amount_in_cents: z.number().int().positive(),
      currency: z.literal('COP'),
    })
    .parse(body.data)
}

router.post(
  '/create-transaction',
  optionalAuth,
  checkoutLimiter,
  async (req: AuthRequest, res: Response) => {
    const { orderId } = z.object({ orderId: z.string().cuid() }).parse(req.body)
    const order = await prisma.order.findUnique({ where: { id: orderId } })
    if (!order) throw Object.assign(new Error('Order not found'), { statusCode: 404 })
    if (!canAccessOrder(req, order))
      return res
        .status(req.user ? 403 : 401)
        .json({ success: false, error: 'Order access required' })
    if (order.paymentMethod !== 'wompi' || order.status === 'cancelled')
      throw Object.assign(new Error('Order is not eligible for online payment'), {
        statusCode: 409,
      })
    if (order.paymentStatus === 'paid')
      return res.json({
        success: true,
        data: { id: order.paymentId, status: 'APPROVED', alreadyPaid: true },
      })
    if (!config.wompi.enabled)
      return res.status(503).json({ success: false, error: 'Online payments are not configured' })
    const attempt = await prisma.$transaction(async (tx) => {
      await lockShift(tx)
      const current = await tx.order.findUniqueOrThrow({ where: { id: orderId } })
      if (current.paymentStatus === 'paid' || current.status === 'cancelled')
        throw Object.assign(new Error('Order no longer accepts payment'), { statusCode: 409 })
      const existing = await tx.paymentAttempt.findFirst({
        where: { orderId, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
      })
      return existing ?? tx.paymentAttempt.create({ data: { id: crypto.randomUUID(), orderId } })
    })
    const amount = cents(order.total)
    const integrity = crypto
      .createHash('sha256')
      .update(`${attempt.id}${amount}COP${config.wompi.integritySecret}`)
      .digest('hex')
    const redirect = new URL('/pagos/respuesta', config.corsOrigin)
    redirect.searchParams.set('order', order.id)
    const checkout = new URL('https://checkout.wompi.co/p/')
    checkout.search = new URLSearchParams({
      'public-key': config.wompi.publicKey,
      currency: 'COP',
      'amount-in-cents': String(amount),
      reference: attempt.id,
      'signature:integrity': integrity,
      'redirect-url': redirect.toString(),
      ...(order.customerEmail ? { 'customer-data:email': order.customerEmail } : {}),
    }).toString()
    metrics.inc('paymentsInitiated')
    res.json({
      success: true,
      data: { payment_link: checkout.toString(), reference: attempt.id, status: 'PENDING' },
    })
  },
)

router.get('/orders/:orderId', optionalAuth, async (req: AuthRequest, res: Response) => {
  const id = z.string().cuid().parse(req.params.orderId)
  const order = await prisma.order.findUnique({ where: { id } })
  if (!order) return res.status(404).json({ success: false, error: 'Order not found' })
  if (!canAccessOrder(req, order))
    return res.status(403).json({ success: false, error: 'Order access required' })
  res.json({
    success: true,
    data: {
      id: order.id,
      receiptNumber: order.receiptNumber,
      paymentStatus: order.paymentStatus,
      total: order.total,
    },
  })
})

router.get('/transactions/:id', authenticate, async (req: AuthRequest, res: Response) => {
  const id = z.string().min(1).max(200).parse(req.params.id)
  const order = await prisma.order.findFirst({ where: { paymentId: id } })
  if (req.user!.role !== 'admin' && (!order || !canAccessOrder(req, order)))
    return res.status(403).json({ success: false, error: 'Transaction access denied' })
  const transaction = await wompiTransaction(id)
  res.json({ success: true, data: transaction })
})

router.get('/status', authenticate, requireAdmin, async (_req: AuthRequest, res: Response) => {
  const needsReview = await prisma.paymentEvent.count({ where: { needsReview: true } })
  res.json({
    success: true,
    data: {
      enabled: config.wompi.enabled,
      mode: config.wompi.mode,
      publicKeyConfigured: Boolean(config.wompi.publicKey),
      privateKeyConfigured: Boolean(config.wompi.privateKey),
      eventsSecretConfigured: Boolean(config.wompi.eventsSecret),
      integritySecretConfigured: Boolean(config.wompi.integritySecret),
      needsReview,
    },
  })
})

router.get('/review', authenticate, requireAdmin, async (_req: AuthRequest, res: Response) => {
  res.json({
    success: true,
    data: await prisma.paymentEvent.findMany({
      where: { needsReview: true },
      orderBy: { processedAt: 'desc' },
      take: 100,
    }),
  })
})

router.get('/', authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  const { limit, status } = z
    .object({
      limit: z.coerce.number().int().min(1).max(200).default(50),
      status: z.enum(['pending', 'paid', 'failed']).optional(),
    })
    .parse(req.query)
  const orders = await prisma.order.findMany({
    where: { paymentMethod: 'wompi', ...(status ? { paymentStatus: status } : {}) },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
  res.json({ success: true, data: orders })
})

function getValueByPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in acc) {
      return (acc as Record<string, unknown>)[key]
    }
    return undefined
  }, obj)
}

function safeEqualHex(a: string, b: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(a) || !/^[a-f0-9]{64}$/i.test(b)) return false
  const aBuf = Buffer.from(a.toLowerCase(), 'hex')
  const bBuf = Buffer.from(b.toLowerCase(), 'hex')
  if (aBuf.length !== bBuf.length) return false
  return crypto.timingSafeEqual(aBuf, bBuf)
}

function verifyWebhookSignature(body: Record<string, unknown>, headerChecksum: string): boolean {
  const secret = config.wompi.eventsSecret
  if (!secret) return false

  const signature = body.signature
  if (!signature || typeof signature !== 'object') return false

  const properties = (signature as Record<string, unknown>).properties
  const timestamp = body.timestamp
  if (!Number.isSafeInteger(timestamp) || Number(timestamp) <= 0) return false
  if (!Array.isArray(properties)) return false

  const data = (body.data ?? {}) as Record<string, unknown>
  const values = properties
    .map((prop) => (typeof prop === 'string' ? getValueByPath(data, prop) : undefined))
    .map((value) => (value == null ? '' : String(value)))

  const payload = values.join('') + String(timestamp ?? '') + secret
  const digest = crypto.createHash('sha256').update(payload).digest('hex')

  const bodyChecksum = String((signature as Record<string, unknown>).checksum ?? '')
  const bodyMatches = bodyChecksum ? safeEqualHex(digest, bodyChecksum) : false
  const headerMatches = headerChecksum ? safeEqualHex(digest, headerChecksum) : false
  return bodyMatches || headerMatches
}

router.post('/webhook', async (req: AuthRequest, res: Response) => {
  if (!config.wompi.enabled || !config.wompi.eventsSecret)
    return res.status(503).json({ success: false, error: 'Webhook not configured' })
  const body = (req.body ?? {}) as Record<string, unknown>
  if (!verifyWebhookSignature(body, req.get('x-event-checksum') ?? '')) {
    metrics.inc('paymentsWebhookRejected')
    return res.status(401).json({ success: false, error: 'Invalid signature' })
  }
  if (body.environment !== (config.wompi.mode === 'production' ? 'prod' : 'test'))
    return res.status(400).json({ success: false, error: 'Incorrect payment environment' })
  if (body.event !== 'transaction.updated') return res.json({ success: true })
  const event = z
    .object({
      data: z.object({
        transaction: z.object({ id: z.string().min(1).max(200), status: z.string() }),
      }),
    })
    .parse(body)
  const eventId = `${event.data.transaction.id}:${event.data.transaction.status}`
  if (await prisma.paymentEvent.findUnique({ where: { id: eventId } }))
    return res.json({ success: true })
  // The provider lookup is authoritative for reference, amount, currency and current state.
  // A transient provider/database failure returns 5xx so Wompi retries the event.
  const transaction = await wompiTransaction(event.data.transaction.id)
  await prisma.$transaction(
    async (tx) => {
      await lockShift(tx)
      if (await tx.paymentEvent.findUnique({ where: { id: eventId } })) return
      const attempt = await tx.paymentAttempt.findUnique({ where: { id: transaction.reference } })
      const order = attempt
        ? await tx.order.findUnique({ where: { id: attempt.orderId } })
        : await tx.order.findFirst({
            where: {
              OR: [{ id: transaction.reference }, { receiptNumber: transaction.reference }],
            },
          })
      let reason: string | undefined
      if (!order || order.paymentMethod !== 'wompi')
        reason = 'Order not found or payment method mismatch'
      else if (cents(order.total) !== transaction.amount_in_cents) {
        reason = 'Amount mismatch'
        metrics.inc('paymentsAmountMismatch')
      } else if (transaction.status === 'APPROVED') {
        if (order.paymentStatus === 'paid' && order.paymentId !== transaction.id)
          reason = 'Duplicate approved payment requires refund review'
        else {
          await OrderService.applyPayment(tx, order.id, 'paid', transaction.id)
          if (order.status === 'cancelled')
            reason = 'Payment received for cancelled order requires refund review'
        }
      } else if (['DECLINED', 'ERROR'].includes(transaction.status)) {
        if (order.paymentStatus !== 'paid')
          await OrderService.applyPayment(tx, order.id, 'failed', transaction.id)
      } else if (transaction.status === 'VOIDED') reason = 'Voided payment requires reconciliation'
      if (attempt)
        await tx.paymentAttempt.update({
          where: { id: attempt.id },
          data: { status: transaction.status, paymentId: transaction.id },
        })
      await tx.paymentEvent.create({
        data: {
          id: eventId,
          transactionId: transaction.id,
          status: transaction.status,
          needsReview: Boolean(reason),
          reason,
        },
      })
      if (reason)
        logger.error('payment requires reconciliation', { transactionId: transaction.id, reason })
    },
    { maxWait: 10000, timeout: 15000 },
  )
  metrics.inc('paymentsWebhookProcessed')
  eventBus.broadcast('payments.updated', { transactionId: transaction.id })
  res.json({ success: true })
})

export default router
