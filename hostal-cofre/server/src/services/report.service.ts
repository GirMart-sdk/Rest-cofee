import { businessDayRange, businessDate, businessHour } from '../utils/business-time.js'
import { money, sumMoney } from '../utils/money.js'
import prisma from '../db.js'

export class ReportService {
  static async getDailyReport(date?: string) {
    const { start, end } = businessDayRange(date)

    const orders = await prisma.order.findMany({
      where: {
        paidAt: { gte: start, lte: end },
        paymentStatus: 'paid',
      },
      include: { items: { include: { menuItem: true } } },
    })

    const totalSales = sumMoney(orders.map((order) => order.total))
    const totalOrders = orders.length
    const cashSales = orders
      .filter((o) => o.paymentMethod === 'cash')
      .reduce((sum, o) => money(sum + Number(o.total)), 0)
    const digitalSales = orders
      .filter((o) => o.paymentMethod !== 'cash')
      .reduce((sum, o) => money(sum + Number(o.total)), 0)
    const deliveryOrders = orders.filter((o) => o.orderType === 'domicilio').length
    const dineInOrders = orders.filter((o) => o.orderType === 'mesa').length
    const posOrders = orders.filter((o) => o.orderType === 'tienda').length

    const itemCounts: Record<string, { name: string; count: number; revenue: number }> = {}
    for (const order of orders) {
      for (const item of order.items) {
        const key = item.menuItemId
        if (!itemCounts[key]) {
          itemCounts[key] = { name: item.menuItem?.name || 'N/A', count: 0, revenue: 0 }
        }
        itemCounts[key].count += item.quantity
        itemCounts[key].revenue += Number(item.price) * item.quantity
      }
    }
    const topItems = Object.values(itemCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)

    const hourlySales: Record<number, number> = {}
    for (const order of orders) {
      const hour = businessHour(order.paidAt!)
      hourlySales[hour] = money((hourlySales[hour] || 0) + Number(order.total))
    }

    const shifts = await prisma.shift.findMany({
      where: {
        openedAt: { gte: start, lte: end },
      },
    })

    const shiftsLive = await Promise.all(
      shifts.map(async (s) => {
        const shiftOrders = orders.filter((o) => o.collectionShiftId === s.id)
        const totalSales = sumMoney(shiftOrders.map((order) => order.total))
        const totalOrders = shiftOrders.length
        const cashReceived = shiftOrders
          .filter((o) => o.paymentMethod === 'cash')
          .reduce((sum, o) => money(sum + Number(o.total)), 0)
        const digitalTotal = shiftOrders
          .filter((o) => o.paymentMethod !== 'cash')
          .reduce((sum, o) => money(sum + Number(o.total)), 0)
        return {
          id: s.id,
          cashier: s.cashierName,
          shiftPeriod: s.shiftPeriod,
          openingCash: s.openingCash,
          closingCash: s.closingCash,
          totalSales: s.status === 'closed' ? s.totalSales : totalSales,
          totalOrders: s.status === 'closed' ? s.totalOrders : totalOrders,
          cashReceived: s.status === 'closed' ? s.cashReceived : cashReceived,
          digitalTotal: s.status === 'closed' ? s.digitalTotal : digitalTotal,
          status: s.status,
          openedAt: s.openedAt,
          closedAt: s.closedAt,
        }
      }),
    )

    return {
      date: businessDate(start),
      summary: {
        totalSales: parseFloat(totalSales.toFixed(2)),
        totalOrders,
        cashSales: parseFloat(cashSales.toFixed(2)),
        digitalSales: parseFloat(digitalSales.toFixed(2)),
        deliveryOrders,
        dineInOrders,
        posOrders,
        averageTicket: totalOrders > 0 ? parseFloat((totalSales / totalOrders).toFixed(2)) : 0,
      },
      topItems,
      hourlySales: Object.entries(hourlySales)
        .map(([hour, sales]) => ({
          hour: parseInt(hour),
          sales: parseFloat((sales as number).toFixed(2)),
        }))
        .sort((a, b) => a.hour - b.hour),
      shifts: shiftsLive,
    }
  }

  static async getWeeklySummary() {
    const now = new Date()
    const weekAgo = new Date(businessDayRange().start.getTime() - 6 * 24 * 60 * 60 * 1000)

    const orders = await prisma.order.findMany({
      where: {
        paidAt: { gte: weekAgo, lte: now },
        paymentStatus: 'paid',
      },
    })

    const dailyData: Record<string, { sales: number; count: number }> = {}
    for (const order of orders) {
      const day = businessDate(order.paidAt!)
      if (!dailyData[day]) dailyData[day] = { sales: 0, count: 0 }
      dailyData[day].sales = money(dailyData[day].sales + Number(order.total))
      dailyData[day].count += 1
    }

    return {
      totalSales: sumMoney(orders.map((order) => order.total)),
      totalOrders: orders.length,
      dailyBreakdown: Object.entries(dailyData)
        .map(([date, data]) => ({
          date,
          sales: parseFloat((data.sales as number).toFixed(2)),
          count: data.count as number,
        }))
        .sort((a, b) => a.date.localeCompare(b.date)),
    }
  }
}
