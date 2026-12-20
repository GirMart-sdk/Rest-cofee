import { randomUUID, createHash } from 'node:crypto'
import { businessDate } from '../utils/business-time.js'
import {
  Prisma,
  PaymentMethod,
  OrderType,
  OrderStatus,
  PaymentStatus,
  DeliveryZone,
} from '@prisma/client'
import prisma from '../db.js'
import { DeliveryService } from './delivery.service.js'
import { metrics } from '../utils/metrics.js'
import { toPublicOrder } from '../utils/public-order.js'

function generateReceiptNumber(): string {
  return `HC-${businessDate().replaceAll('-', '')}-${randomUUID()}`
}

export async function lockShift(tx: Prisma.TransactionClient) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(70601)`
}

export async function refreshShift(tx: Prisma.TransactionClient, shiftId: string) {
  const orders = await tx.order.findMany({
    where: { collectionShiftId: shiftId, paymentStatus: 'paid' },
  })
  const sum = (values: typeof orders) =>
    values.reduce((total, order) => total.plus(order.total), new Prisma.Decimal(0))
  await tx.shift.update({
    where: { id: shiftId },
    data: {
      totalSales: sum(orders),
      totalOrders: orders.length,
      cashReceived: sum(orders.filter((order) => order.paymentMethod === 'cash')),
      digitalTotal: sum(orders.filter((order) => order.paymentMethod !== 'cash')),
    },
  })
}

export class OrderService {
  static async getAll(
    userId?: string,
    role?: string,
    filters?: { orderType?: string; status?: string },
    pagination?: { page?: number; limit?: number },
    customerEmail?: string,
  ) {
    let where: Prisma.OrderWhereInput = {}
    if (role !== 'admin') {
      const clauses: Prisma.OrderWhereInput[] = []
      if (userId) clauses.push({ userId })
      // Guest orders are not assigned through an unverified email address.
      void customerEmail
      where = clauses.length > 1 ? { OR: clauses } : clauses[0] || { id: '__no_access__' }
    }
    if (filters?.orderType) where.orderType = filters.orderType as OrderType
    if (filters?.status) where.status = filters.status as OrderStatus
    const page = Math.max(1, pagination?.page ?? 1)
    const limit = Math.min(100, Math.max(1, pagination?.limit ?? 50))
    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: { items: { include: { menuItem: true } }, table: true, shift: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ])
    return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) }
  }

  static async getById(id: string) {
    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: { include: { menuItem: true } }, table: true, shift: true },
    })
    if (!order) throw Object.assign(new Error('Order not found'), { statusCode: 404 })
    return order
  }

  static async create(data: {
    customerName: string
    customerPhone: string
    customerEmail?: string
    paymentMethod: string
    userId?: string
    items: Array<{ menuItemId: string; quantity: number }>
    orderType?: string
    tableId?: string
    address?: string
    deliveryZone?: string
    deliveryNotes?: string
    shiftId?: string
    confirmPayment?: boolean
    cashReceived?: number
    idempotencyKey?: string
  }) {
    const requestHash = createHash('sha256')
      .update(JSON.stringify({ ...data, idempotencyKey: undefined }))
      .digest('hex')
    const order = await prisma.$transaction(
      async (tx) => {
        await lockShift(tx)
        if (data.idempotencyKey) {
          const previous = await tx.order.findUnique({
            where: { idempotencyKey: data.idempotencyKey },
            include: { items: { include: { menuItem: true } }, table: true },
          })
          if (previous) {
            if (previous.requestHash !== requestHash)
              throw Object.assign(
                new Error('Idempotency key was already used for a different order'),
                { statusCode: 409 },
              )
            return { ...previous, replayed: true }
          }
        }
        const menuItemIds = data.items.map((item) => item.menuItemId)
        if (new Set(menuItemIds).size !== menuItemIds.length)
          throw Object.assign(new Error('Duplicate menu items are not allowed'), {
            statusCode: 400,
          })
        const menuItems = await tx.menuItem.findMany({ where: { id: { in: menuItemIds } } })
        if (menuItems.length !== menuItemIds.length)
          throw Object.assign(new Error('Menu items not found'), { statusCode: 400 })
        if (menuItems.some((item) => !item.available))
          throw Object.assign(new Error('One or more menu items are unavailable'), {
            statusCode: 409,
          })
        if (data.tableId && !(await tx.table.findUnique({ where: { id: data.tableId } })))
          throw Object.assign(new Error('Table not found'), { statusCode: 404 })
        const prices = new Map(menuItems.map((item) => [item.id, item.price]))
        let subtotal = new Prisma.Decimal(0)
        const orderItems = data.items.map((item) => {
          const price = prices.get(item.menuItemId)!
          subtotal = subtotal.plus(new Prisma.Decimal(price).times(item.quantity))
          return { menuItemId: item.menuItemId, quantity: item.quantity, price }
        })
        if (
          data.orderType === 'domicilio' &&
          !DeliveryService.getZones().some((zone) => zone.name === data.deliveryZone)
        )
          throw Object.assign(new Error('Delivery zone is unavailable'), { statusCode: 400 })
        const deliveryFee =
          data.orderType === 'domicilio' && data.deliveryZone
            ? DeliveryService.getZoneFee(data.deliveryZone)
            : 0
        const total = subtotal.plus(deliveryFee).toDecimalPlaces(2)
        if (total.greaterThan('999999999999.99'))
          throw Object.assign(new Error('Order total exceeds the allowed limit'), {
            statusCode: 400,
          })
        const openShift = await tx.shift.findFirst({ where: { status: 'open' } })
        if (data.shiftId && data.shiftId !== openShift?.id)
          throw Object.assign(new Error('The selected shift is not open'), { statusCode: 409 })
        if (data.confirmPayment && !openShift)
          throw Object.assign(new Error('Open a shift before collecting payment'), {
            statusCode: 409,
          })
        if (data.confirmPayment && data.paymentMethod === 'wompi')
          throw Object.assign(
            new Error('Wompi payments must be confirmed by the payment provider'),
            { statusCode: 400 },
          )
        if (
          data.confirmPayment &&
          data.paymentMethod === 'cash' &&
          (data.cashReceived === undefined || new Prisma.Decimal(data.cashReceived).lessThan(total))
        )
          throw Object.assign(new Error('Cash received is less than the order total'), {
            statusCode: 400,
          })
        const created = await tx.order.create({
          data: {
            customerName: data.customerName,
            customerPhone: data.customerPhone,
            customerEmail: data.customerEmail,
            total,
            paymentMethod: data.paymentMethod as PaymentMethod,
            userId: data.userId,
            orderType: (data.orderType as OrderType) || 'tienda',
            tableId: data.tableId || null,
            address: data.address || null,
            deliveryZone: (data.deliveryZone as DeliveryZone | undefined) || null,
            deliveryFee,
            deliveryNotes: data.deliveryNotes || null,
            receiptNumber: generateReceiptNumber(),
            shiftId: openShift?.id || null,
            idempotencyKey: data.idempotencyKey,
            requestHash,
            paymentStatus: data.confirmPayment ? 'paid' : 'pending',
            paidAt: data.confirmPayment ? new Date() : null,
            collectionShiftId: data.confirmPayment ? openShift!.id : null,
            items: { create: orderItems },
          },
          include: { items: { include: { menuItem: true } }, table: true },
        })
        if (data.confirmPayment) await refreshShift(tx, openShift!.id)
        return { ...created, replayed: false }
      },
      { maxWait: 10000, timeout: 15000 },
    )
    if (!order.replayed) metrics.inc('ordersCreated')
    return order
  }

  static async createFromTable(data: {
    customerName: string
    customerPhone?: string
    customerEmail?: string
    paymentMethod: string
    userId?: string
    items: Array<{ menuItemId: string; quantity: number }>
    tableNumber: number
    shiftId?: string
    confirmPayment?: boolean
    cashReceived?: number
    idempotencyKey?: string
  }) {
    const table = await prisma.table.findUnique({ where: { number: data.tableNumber } })
    if (!table) throw Object.assign(new Error('Table not found'), { statusCode: 404 })

    return this.create({
      ...data,
      customerName: data.customerName,
      customerPhone: data.customerPhone || 'N/A',
      orderType: 'mesa',
      tableId: table.id,
      shiftId: data.shiftId,
    })
  }

  static async getActiveOrdersByTable(tableNumber: number) {
    const table = await prisma.table.findUnique({ where: { number: tableNumber } })
    if (!table) throw Object.assign(new Error('Table not found'), { statusCode: 404 })

    const orders = await prisma.order.findMany({
      where: {
        tableId: table.id,
        status: { in: ['pending', 'preparing', 'ready'] },
      },
      include: { items: { include: { menuItem: true } } },
      orderBy: { createdAt: 'desc' },
    })

    return orders.map(toPublicOrder)
  }

  static async updateStatus(id: string, status: string) {
    const transitions: Record<OrderStatus, OrderStatus[]> = {
      pending: ['preparing', 'cancelled'],
      preparing: ['ready', 'cancelled'],
      ready: ['out_for_delivery', 'delivered', 'cancelled'],
      out_for_delivery: ['delivered', 'cancelled'],
      delivered: [],
      cancelled: [],
    }
    const updated = await prisma.$transaction(async (tx) => {
      await lockShift(tx)
      const order = await tx.order.findUnique({ where: { id } })
      if (!order) throw Object.assign(new Error('Order not found'), { statusCode: 404 })
      if (order.status === status) return order
      if (!transitions[order.status].includes(status as OrderStatus))
        throw Object.assign(new Error('Invalid order status transition'), { statusCode: 409 })
      if (status === 'cancelled' && order.paymentStatus === 'paid')
        throw Object.assign(new Error('A paid order requires a refund before cancellation'), {
          statusCode: 409,
        })
      return tx.order.update({ where: { id }, data: { status: status as OrderStatus } })
    })
    if (status === 'cancelled') metrics.inc('ordersCancelled')
    return updated
  }

  static async applyPayment(
    tx: Prisma.TransactionClient,
    id: string,
    paymentStatus: string,
    paymentId?: string,
  ) {
    await lockShift(tx)
    const order = await tx.order.findUnique({ where: { id } })
    if (!order) throw Object.assign(new Error('Order not found'), { statusCode: 404 })
    if (order.paymentStatus === 'paid') {
      if (
        paymentStatus !== 'paid' ||
        (paymentId && order.paymentId && paymentId !== order.paymentId)
      )
        throw Object.assign(new Error('A confirmed payment cannot be overwritten'), {
          statusCode: 409,
        })
      return order
    }
    const shift =
      paymentStatus === 'paid' ? await tx.shift.findFirst({ where: { status: 'open' } }) : null
    const updated = await tx.order.update({
      where: { id },
      data: {
        paymentStatus: paymentStatus as PaymentStatus,
        paymentId,
        ...(paymentStatus === 'paid'
          ? { paidAt: new Date(), collectionShiftId: shift?.id ?? null }
          : {}),
      },
    })
    if (shift) await refreshShift(tx, shift.id)
    return updated
  }

  static async updatePayment(id: string, paymentStatus: string, paymentId?: string) {
    return prisma.$transaction((tx) => this.applyPayment(tx, id, paymentStatus, paymentId), {
      maxWait: 10000,
      timeout: 15000,
    })
  }
}
