import { describe, it, expect, vi, beforeAll, afterAll, afterEach, beforeEach } from 'vitest'
import request from 'supertest'
import crypto from 'node:crypto'
import {
  createTestApp,
  createUser,
  createOrder,
  generateToken,
  cleanupData,
  prisma,
} from './helpers.js'
import { errorHandler } from '../src/middleware/errors.js'
import { config } from '../src/config/index.js'
import { orderAccessToken } from '../src/utils/order-access.js'

let app: ReturnType<typeof createTestApp>
const fetchMock = vi.fn()
beforeAll(async () => {
  app = createTestApp()
  const { default: routes } = await import('../src/routes/payments.js')
  app.use('/api/payments', routes)
  app.use(errorHandler)
})
beforeEach(() => {
  config.wompi.enabled = true
  config.wompi.publicKey = 'pub_test_fixture'
  config.wompi.integritySecret = 'test_integrity_fixture'
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await cleanupData()
})
afterAll(async () => {
  await prisma.$disconnect()
})

async function payable() {
  const { user } = await createUser()
  const order = await createOrder({ paymentMethod: 'wompi' })
  await prisma.order.update({ where: { id: order.id }, data: { userId: user.id } })
  return { order, token: generateToken(user) }
}
function provider(transaction: Record<string, unknown>) {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ data: transaction }) })
}
function signed(transaction: Record<string, unknown>, reference?: string) {
  const timestamp = Math.floor(Date.now() / 1000)
  const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents']
  const payload = `${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${config.wompi.eventsSecret}`
  return {
    event: 'transaction.updated',
    environment: 'test',
    timestamp,
    data: { transaction: { ...transaction, ...(reference ? { reference } : {}) } },
    signature: { properties, checksum: crypto.createHash('sha256').update(payload).digest('hex') },
  }
}
function transaction(
  order: { id: string; total: unknown },
  status = 'APPROVED',
  id = 'txn-fixture',
) {
  return {
    id,
    status,
    reference: order.id,
    currency: 'COP',
    amount_in_cents: Math.round(Number(order.total) * 100),
  }
}

describe('hosted Wompi checkout', () => {
  it('uses the stored amount and creates an authenticated hosted checkout without card data', async () => {
    const { order, token } = await payable()
    const result = await request(app)
      .post('/api/payments/create-transaction')
      .set('Authorization', `Bearer ${token}`)
      .send({ orderId: order.id, amount: 1 })
    expect(result.status).toBe(200)
    const checkout = new URL(result.body.data.payment_link)
    expect(checkout.origin).toBe('https://checkout.wompi.co')
    expect(checkout.searchParams.get('amount-in-cents')).toBe(
      String(Math.round(Number(order.total) * 100)),
    )
    expect(checkout.searchParams.get('signature:integrity')).toHaveLength(64)
    expect(fetchMock).not.toHaveBeenCalled()
    const second = await request(app)
      .post('/api/payments/create-transaction')
      .set('Authorization', `Bearer ${token}`)
      .send({ orderId: order.id })
    expect(second.body.data.reference).toBe(result.body.data.reference)
    expect(await prisma.paymentAttempt.count()).toBe(1)
  })
  it('allows a guest only with the order access grant', async () => {
    const order = await createOrder({ paymentMethod: 'wompi' })
    const denied = await request(app)
      .post('/api/payments/create-transaction')
      .send({ orderId: order.id })
    expect(denied.status).toBe(401)
    const allowed = await request(app)
      .post('/api/payments/create-transaction')
      .set('X-Order-Token', orderAccessToken(order.id))
      .send({ orderId: order.id })
    expect(allowed.status).toBe(200)
  })
  it('denies another customer even when authenticated', async () => {
    const { order } = await payable()
    const { user } = await createUser()
    const result = await request(app)
      .post('/api/payments/create-transaction')
      .set('Authorization', `Bearer ${generateToken(user)}`)
      .send({ orderId: order.id })
    expect(result.status).toBe(403)
  })
  it('returns the existing confirmed payment', async () => {
    const { order, token } = await payable()
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: 'paid', paymentId: 'already-paid' },
    })
    const result = await request(app)
      .post('/api/payments/create-transaction')
      .set('Authorization', `Bearer ${token}`)
      .send({ orderId: order.id })
    expect(result.body.data.alreadyPaid).toBe(true)
    expect(await prisma.paymentAttempt.count()).toBe(0)
  })
  it('does not offer checkout while disabled', async () => {
    config.wompi.enabled = false
    const { order, token } = await payable()
    expect(
      (
        await request(app)
          .post('/api/payments/create-transaction')
          .set('Authorization', `Bearer ${token}`)
          .send({ orderId: order.id })
      ).status,
    ).toBe(503)
  })
  it('validates IDs and rejects missing orders', async () => {
    expect(
      (await request(app).post('/api/payments/create-transaction').send({ orderId: 'bad' })).status,
    ).toBe(400)
    expect(
      (
        await request(app)
          .post('/api/payments/create-transaction')
          .send({ orderId: 'c00000000000000000000001' })
      ).status,
    ).toBe(404)
  })
  it('exposes only a payment summary to the owner', async () => {
    const { order, token } = await payable()
    const result = await request(app)
      .get(`/api/payments/orders/${order.id}`)
      .set('Authorization', `Bearer ${token}`)
    expect(result.status).toBe(200)
    expect(result.body.data).not.toHaveProperty('customerPhone')
    expect((await request(app).get(`/api/payments/orders/${order.id}`)).status).toBe(403)
  })
  it('protects transaction lookup and allows the owner of a linked transaction', async () => {
    const { order, token } = await payable()
    await prisma.order.update({ where: { id: order.id }, data: { paymentId: 'txn-linked' } })
    provider(transaction(order, 'APPROVED', 'txn-linked'))
    expect(
      (
        await request(app)
          .get('/api/payments/transactions/txn-linked')
          .set('Authorization', `Bearer ${token}`)
      ).status,
    ).toBe(200)
    expect(
      (
        await request(app)
          .get('/api/payments/transactions/txn-other')
          .set('Authorization', `Bearer ${token}`)
      ).status,
    ).toBe(403)
  })
})

describe('Wompi event processing', () => {
  it('fails closed when disabled or the signature is invalid', async () => {
    config.wompi.enabled = false
    expect((await request(app).post('/api/payments/webhook').send({})).status).toBe(503)
    config.wompi.enabled = true
    expect((await request(app).post('/api/payments/webhook').send({})).status).toBe(401)
  })
  it('processes a confirmed payment exactly once and ignores stale failure notifications', async () => {
    const { order } = await payable()
    const tx = transaction(order)
    provider(tx)
    const body = signed(tx)
    expect((await request(app).post('/api/payments/webhook').send(body)).status).toBe(200)
    expect((await request(app).post('/api/payments/webhook').send(body)).status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(await prisma.paymentEvent.count()).toBe(1)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe(
      'paid',
    )
    provider(transaction(order, 'DECLINED'))
    expect(
      (
        await request(app)
          .post('/api/payments/webhook')
          .send(signed(transaction(order, 'DECLINED')))
      ).status,
    ).toBe(200)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe(
      'paid',
    )
  })
  it('stores failed payments and marks mismatched amounts for reconciliation', async () => {
    const { order } = await payable()
    provider(transaction(order, 'DECLINED'))
    await request(app)
      .post('/api/payments/webhook')
      .send(signed(transaction(order, 'DECLINED')))
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe(
      'failed',
    )
    const tx = { ...transaction(order), amount_in_cents: 1 }
    provider(tx)
    await request(app).post('/api/payments/webhook').send(signed(tx))
    expect(await prisma.paymentEvent.count({ where: { needsReview: true } })).toBe(1)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe(
      'failed',
    )
  })
  it('returns 5xx on provider failure so delivery is retried', async () => {
    const { order } = await payable()
    fetchMock.mockResolvedValue({ ok: false, status: 503 })
    expect(
      (
        await request(app)
          .post('/api/payments/webhook')
          .send(signed(transaction(order)))
      ).status,
    ).toBe(503)
    expect(await prisma.paymentEvent.count()).toBe(0)
  })
  it('rolls back a transient database error without acknowledging the event', async () => {
    const { order } = await payable()
    provider(transaction(order))
    vi.spyOn(prisma, '$transaction').mockRejectedValueOnce(new Error('Temporary database failure'))
    expect(
      (
        await request(app)
          .post('/api/payments/webhook')
          .send(signed(transaction(order)))
      ).status,
    ).toBe(500)
    expect(await prisma.paymentEvent.count()).toBe(0)
  })
  it('uses provider reference rather than the browser/event reference', async () => {
    const { order } = await payable()
    provider(transaction(order))
    expect(
      (
        await request(app)
          .post('/api/payments/webhook')
          .send(signed(transaction(order), 'unknown'))
      ).status,
    ).toBe(200)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe(
      'paid',
    )
  })
  it('rejects events from the other environment', async () => {
    const { order } = await payable()
    expect(
      (
        await request(app)
          .post('/api/payments/webhook')
          .send({ ...signed(transaction(order)), environment: 'prod' })
      ).status,
    ).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('records unknown orders for review', async () => {
    const tx = {
      id: 'unknown',
      reference: 'unknown',
      amount_in_cents: 100,
      currency: 'COP',
      status: 'APPROVED',
    }
    provider(tx)
    expect((await request(app).post('/api/payments/webhook').send(signed(tx))).status).toBe(200)
    expect(await prisma.paymentEvent.count({ where: { needsReview: true } })).toBe(1)
  })
})
