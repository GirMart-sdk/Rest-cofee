import { Prisma } from '@prisma/client'
import { config } from '../config/index.js'
import { dateSchema } from '../utils/business-time.js'
import { ReservationStatus } from '@prisma/client'
import prisma from '../db.js'

// Ventana de ocupación estimada por reserva (en horas).
const OCCUPANCY_WINDOW_MIN = 2 * 60

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd
}

export class ReservationService {
  static async getAll(
    userId?: string,
    role?: string,
    pagination?: { page?: number; limit?: number },
  ) {
    const where = role === 'admin' ? {} : { userId }
    const page = Math.max(1, pagination?.page ?? 1)
    const limit = Math.min(100, Math.max(1, pagination?.limit ?? 100))
    const [items, total] = await Promise.all([
      prisma.reservation.findMany({
        where,
        include: { table: true },
        orderBy: { date: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.reservation.count({ where }),
    ])
    return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) }
  }

  static async getById(id: string) {
    const reservation = await prisma.reservation.findUnique({
      where: { id },
      include: { table: true },
    })
    if (!reservation) throw Object.assign(new Error('Reservation not found'), { statusCode: 404 })
    return reservation
  }

  static async getTables() {
    return prisma.table.findMany({ orderBy: { number: 'asc' } })
  }

  static validateSchedule(date: string, time: string) {
    dateSchema.parse(date)
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
      throw Object.assign(new Error('Invalid time'), { statusCode: 400 })
    if (time < config.restaurant.reservationOpen || time >= config.restaurant.reservationClose)
      throw Object.assign(new Error('Reservation time is outside opening hours'), {
        statusCode: 400,
      })
    if (new Date(`${date}T${time}:00-05:00`).getTime() <= Date.now())
      throw Object.assign(new Error('Reservations must be in the future'), { statusCode: 400 })
  }

  static async create(data: {
    id?: string
    name: string
    phone: string
    email?: string
    date: string
    time: string
    guests: number
    tableId?: string
    notes?: string
    userId?: string
  }) {
    this.validateSchedule(data.date, data.time)
    return prisma.$transaction(async (tx) => {
      if (data.tableId) {
        await this.assertTableAvailable(
          data.tableId,
          data.date,
          data.time,
          tx,
          undefined,
          data.guests,
        )
      }
      return tx.reservation.create({
        data: { ...data, date: new Date(data.date) },
        include: { table: true },
      })
    })
  }

  static async assertTableAvailable(
    tableId: string,
    date: string,
    time: string,
    tx: Prisma.TransactionClient = prisma,
    excludeId?: string,
    guests?: number,
  ) {
    // A row lock serializes reservations for the same table, including status changes.
    await tx.$queryRaw`SELECT "id" FROM "Table" WHERE "id" = ${tableId} FOR UPDATE`
    const table = await tx.table.findUnique({ where: { id: tableId } })
    if (!table) throw Object.assign(new Error('Table not found'), { statusCode: 404 })
    if (guests && guests > table.capacity)
      throw Object.assign(new Error('Guest count exceeds table capacity'), { statusCode: 400 })
    const start = new Date(`${date}T${time}:00Z`).getTime()
    const day = new Date(date).getTime()
    const existing = await tx.reservation.findMany({
      where: {
        tableId,
        date: { gte: new Date(day - 86400000), lte: new Date(day + 86400000) },
        status: { not: 'cancelled' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    })
    for (const reservation of existing) {
      const other = reservation.date.getTime() + toMinutes(reservation.time) * 60000
      if (
        overlaps(
          start,
          start + OCCUPANCY_WINDOW_MIN * 60000,
          other,
          other + OCCUPANCY_WINDOW_MIN * 60000,
        )
      )
        throw Object.assign(new Error('Table is already reserved at that time'), {
          statusCode: 409,
        })
    }
  }

  static async updateStatus(id: string, status: string) {
    return prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({ where: { id } })
      if (!reservation) throw Object.assign(new Error('Reservation not found'), { statusCode: 404 })
      if (status !== 'cancelled' && reservation.tableId)
        await this.assertTableAvailable(
          reservation.tableId,
          reservation.date.toISOString().slice(0, 10),
          reservation.time,
          tx,
          id,
          reservation.guests,
        )
      return tx.reservation.update({ where: { id }, data: { status: status as ReservationStatus } })
    })
  }
}
