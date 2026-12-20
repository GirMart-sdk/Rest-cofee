import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { randomUUID } from 'node:crypto'
import {
  createTestApp,
  createUser,
  createMenuItem,
  createTable,
  generateToken,
  prisma,
  cleanupData,
} from './helpers.js'
import { OrderService } from '../src/services/order.service.js'
import { ShiftService } from '../src/services/shift.service.js'
import { ReservationService } from '../src/services/reservation.service.js'
import { ReportService } from '../src/services/report.service.js'
import { errorHandler } from '../src/middleware/errors.js'
import { businessDate, businessDayRange, dateSchema } from '../src/utils/business-time.js'
import { cents, sumMoney } from '../src/utils/money.js'

let app: ReturnType<typeof createTestApp>
beforeAll(async () => {
  app = createTestApp()
  const { default: orders } = await import('../src/routes/orders.js')
  const { default: auth } = await import('../src/routes/auth.js')
  app.use('/api/orders', orders)
  app.use('/api/auth', auth)
  app.use(errorHandler)
})
afterEach(async () => {
  await cleanupData()
})
afterAll(async () => {
  await prisma.$disconnect()
})

async function basket() {
  const item = await createMenuItem()
  return {
    item,
    data: {
      customerName: 'Cliente',
      customerPhone: '3001234567',
      paymentMethod: 'cash',
      items: [{ menuItemId: item.id, quantity: 1 }],
    },
  }
}

describe('production business invariants', () => {
  it('stores exact cents and uses the Colombian business day at UTC midnight', () => {
    expect(sumMoney(['0.10', '0.20'])).toBe(0.3)
    expect(cents('123.45')).toBe(12345)
    expect(businessDate(new Date('2026-12-20T02:00:00Z'))).toBe('2026-12-19')
    expect(businessDayRange('2026-12-19').start.toISOString()).toBe('2026-12-19T05:00:00.000Z')
    expect(dateSchema.safeParse('2026-02-30').success).toBe(false)
  })
  it('does not sell unavailable products or silently merge duplicate lines', async () => {
    const { item, data } = await basket()
    await prisma.menuItem.update({ where: { id: item.id }, data: { available: false } })
    await expect(OrderService.create(data)).rejects.toThrow('unavailable')
    await expect(
      OrderService.create({ ...data, items: [...data.items, ...data.items] }),
    ).rejects.toThrow('Duplicate')
    expect(await prisma.order.count()).toBe(0)
  })
  it('creates one order under concurrent retries and rejects key reuse with other contents', async () => {
    const { data } = await basket()
    const input = { ...data, idempotencyKey: randomUUID() }
    const [first, second] = await Promise.all([
      OrderService.create(input),
      OrderService.create(input),
    ])
    expect(first.id).toBe(second.id)
    expect(await prisma.order.count()).toBe(1)
    await expect(OrderService.create({ ...input, customerName: 'Otro' })).rejects.toThrow(
      'different order',
    )
  })
  it('counts only paid orders and freezes a closed cash shift', async () => {
    const { user } = await createUser('admin')
    const shift = await ShiftService.open({
      userId: user.id,
      cashierName: 'Caja',
      shiftPeriod: 'manana',
      openingCash: 100000,
    })
    const { item, data } = await basket()
    await OrderService.create(data)
    await OrderService.create({ ...data, paymentMethod: 'nequi' })
    let report = await ReportService.getDailyReport()
    expect(report.summary.totalSales).toBe(0)
    const paid = await OrderService.create({
      ...data,
      confirmPayment: true,
      cashReceived: Number(item.price),
    })
    expect(paid.paymentStatus).toBe('paid')
    report = await ReportService.getDailyReport()
    expect(report.summary.totalSales).toBe(Number(item.price))
    const closed = await ShiftService.close(shift.id, 100000 + Number(item.price))
    expect(closed.cashMismatch).toBe(0)
    await expect(
      OrderService.create({ ...data, confirmPayment: true, cashReceived: Number(item.price) }),
    ).rejects.toThrow('Open a shift')
    await expect(OrderService.updatePayment(paid.id, 'failed')).rejects.toThrow(
      'cannot be overwritten',
    )
  })
  it('cannot confirm payment through a customer request or claim another customer email', async () => {
    const { user } = await createUser()
    const { data } = await basket()
    const response = await request(app)
      .post('/api/orders')
      .send({ ...data, confirmPayment: true })
    expect(response.status).toBe(403)
    await request(app)
      .post('/api/orders')
      .send({ ...data, customerEmail: user.email })
    const own = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${generateToken(user)}`)
    expect(own.body.data).toHaveLength(0)
    expect(
      (
        await request(app)
          .get('/api/orders?page=abc')
          .set('Authorization', `Bearer ${generateToken(user)}`)
      ).status,
    ).toBe(400)
  })
  it('serializes simultaneous shift openings', async () => {
    const { user } = await createUser('admin')
    const data = { userId: user.id, cashierName: 'Caja', shiftPeriod: 'manana', openingCash: 1000 }
    const results = await Promise.allSettled([ShiftService.open(data), ShiftService.open(data)])
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(await prisma.shift.count({ where: { status: 'open' } })).toBe(1)
  })
  it('serializes simultaneous reservations and validates real table capacity and time', async () => {
    const table = await createTable()
    const date = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
    const data = {
      name: 'Reserva',
      phone: '3001234567',
      date,
      time: '18:00',
      guests: 2,
      tableId: table.id,
    }
    const results = await Promise.allSettled([
      ReservationService.create(data),
      ReservationService.create(data),
    ])
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    await expect(
      ReservationService.create({ ...data, time: '21:00', guests: table.capacity + 1 }),
    ).rejects.toThrow('capacity')
    await expect(ReservationService.create({ ...data, time: '25:99' })).rejects.toThrow(
      'Invalid time',
    )
    await expect(ReservationService.create({ ...data, date: '2020-01-01' })).rejects.toThrow(
      'future',
    )
  })
  it('does not reactivate a cancelled reservation over an existing booking', async () => {
    const table = await createTable()
    const date = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
    const data = {
      name: 'Reserva',
      phone: '3001234567',
      date,
      time: '18:00',
      guests: 2,
      tableId: table.id,
    }
    const first = await ReservationService.create(data)
    await ReservationService.updateStatus(first.id, 'cancelled')
    await ReservationService.create(data)
    await expect(ReservationService.updateStatus(first.id, 'confirmed')).rejects.toThrow(
      'already reserved',
    )
  })
  it('consumes recovery links once, invalidates access sessions and rejects recovery tokens as access tokens', async () => {
    const { user } = await createUser()
    const recovery = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: user.email })
    const token = recovery.body.debug.resetToken
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)).status,
    ).toBe(401)
    expect(
      (
        await request(app)
          .post('/api/auth/reset-password')
          .send({ token, newPassword: 'NewSecure!123' })
      ).status,
    ).toBe(200)
    expect(
      (
        await request(app)
          .post('/api/auth/reset-password')
          .send({ token, newPassword: 'AgainSecure!123' })
      ).status,
    ).toBe(400)
    expect(
      (
        await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${generateToken(user)}`)
      ).status,
    ).toBe(401)
  })
})
