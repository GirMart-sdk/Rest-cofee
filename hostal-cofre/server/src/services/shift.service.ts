import { lockShift, refreshShift } from './order.service.js'
import { money, sumMoney } from '../utils/money.js'
import { businessDayRange } from '../utils/business-time.js'
import { ShiftPeriod } from '@prisma/client'
import prisma from '../db.js'

export class ShiftService {
  static async getAll() {
    return prisma.shift.findMany({
      include: { user: { select: { id: true, name: true } }, orders: true },
      orderBy: { openedAt: 'desc' },
    })
  }

  static async getCurrent() {
    const shifts = await prisma.shift.findMany({
      where: { status: 'open' },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { openedAt: 'desc' },
    })

    const shiftsLive = await Promise.all(
      shifts.map(async (shift) => {
        const orders = await prisma.order.findMany({
          where: { collectionShiftId: shift.id, paymentStatus: 'paid' },
        })
        const totalSales = sumMoney(orders.map((order) => order.total))
        const totalOrders = orders.length
        const cashReceived = orders
          .filter((o) => o.paymentMethod === 'cash')
          .reduce((sum, o) => money(sum + Number(o.total)), 0)
        const digitalTotal = orders
          .filter((o) => o.paymentMethod !== 'cash')
          .reduce((sum, o) => money(sum + Number(o.total)), 0)
        const salesByType: Record<string, number> = {}
        const ordersByType: Record<string, number> = {}
        for (const order of orders) {
          salesByType[order.orderType] = money(
            (salesByType[order.orderType] || 0) + Number(order.total),
          )
          ordersByType[order.orderType] = (ordersByType[order.orderType] || 0) + 1
        }
        return {
          ...shift,
          totalSales,
          totalOrders,
          cashReceived,
          digitalTotal,
          salesByType,
          ordersByType,
        }
      }),
    )

    return shiftsLive
  }

  static async getById(id: string) {
    const shift = await prisma.shift.findUnique({
      where: { id },
      include: { user: { select: { id: true, name: true } }, orders: { include: { items: true } } },
    })
    if (!shift) throw Object.assign(new Error('Shift not found'), { statusCode: 404 })
    return shift
  }

  static async open(data: {
    userId: string
    cashierName: string
    shiftPeriod: string
    openingCash: number
    notes?: string
  }) {
    return prisma.$transaction(async (tx) => {
      await lockShift(tx)
      if (await tx.shift.findFirst({ where: { status: 'open' } }))
        throw Object.assign(
          new Error('There is already an open shift. Close it before opening a new one.'),
          { statusCode: 400 },
        )
      return tx.shift.create({
        data: { ...data, shiftPeriod: data.shiftPeriod as ShiftPeriod, status: 'open' },
        include: { user: { select: { id: true, name: true } } },
      })
    })
  }

  static async close(id: string, closingCash: number, notes?: string) {
    return prisma.$transaction(async (tx) => {
      await lockShift(tx)
      const shift = await tx.shift.findUnique({ where: { id } })
      if (!shift) throw Object.assign(new Error('Shift not found'), { statusCode: 404 })
      if (shift.status === 'closed')
        throw Object.assign(new Error('Shift is already closed'), { statusCode: 400 })
      await refreshShift(tx, id)
      const closed = await tx.shift.update({
        where: { id },
        data: {
          status: 'closed',
          closingCash,
          closedAt: new Date(),
          ...(notes !== undefined ? { notes } : {}),
        },
        include: { user: { select: { id: true, name: true } } },
      })
      const expectedCash = sumMoney([closed.openingCash, closed.cashReceived])
      return { ...closed, expectedCash, cashMismatch: money(closingCash - expectedCash) }
    })
  }

  static async getShiftSummary(id: string) {
    const shift = await this.getById(id)
    const orders = await prisma.order.findMany({
      where: { collectionShiftId: id, paymentStatus: 'paid' },
      include: { items: { include: { menuItem: true } } },
    })

    const paymentMethods: Record<string, number> = {}
    const orderTypes: Record<string, number> = {}
    for (const order of orders) {
      paymentMethods[order.paymentMethod] = money(
        (paymentMethods[order.paymentMethod] || 0) + Number(order.total),
      )
      orderTypes[order.orderType] = (orderTypes[order.orderType] || 0) + 1
    }

    return {
      ...shift,
      orders,
      breakdown: { paymentMethods, orderTypes },
    }
  }

  static async getByPeriod(date?: string) {
    const { start: startOfDay, end: endOfDay } = businessDayRange(date)

    return prisma.shift.findMany({
      where: {
        openedAt: { gte: startOfDay, lte: endOfDay },
      },
      include: { user: { select: { id: true, name: true } }, orders: true },
      orderBy: { openedAt: 'asc' },
    })
  }
}
