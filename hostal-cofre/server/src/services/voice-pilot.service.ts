import { randomUUID, randomBytes } from 'node:crypto'
import { Prisma } from '@prisma/client'
import prisma from '../db.js'
import { OrderService } from './order.service.js'
import { ReservationService } from './reservation.service.js'
import { interpretVoice, normalized, voiceIntentSchema, type VoiceContext } from './voice-intent.js'

type OrderData = Parameters<typeof OrderService.create>[0]
type ReservationData = Parameters<typeof ReservationService.create>[0]
type Draft = {
  id: string
  owner: string
  ownerEmail: string
  expiresAt: number
  action: 'create_order' | 'create_reservation'
  lines: string[]
  order?: OrderData
  reservation?: ReservationData
  prices?: Record<string, string>
  running?: Promise<unknown>
}
const drafts = new Map<string, Draft>()
const ttl = 10 * 60 * 1000
export type VoicePlanResult =
  | { kind: 'query'; title: string; lines: string[] }
  | { kind: 'clarification'; message: string }
  | { kind: 'draft'; id: string; action: string; lines: string[]; expiresAt: string }
const failure = (message: string, statusCode = 400) =>
  Object.assign(new Error(message), { statusCode })

function productMatches(requested: string, product: string) {
  const words = normalized(requested).split(/\s+/)
  const productWords = normalized(product).split(/\s+/)
  return words.every((word) =>
    productWords.some(
      (item) =>
        item === word ||
        (word.length >= 4 && item.length >= 4 && (word.startsWith(item) || item.startsWith(word))),
    ),
  )
}

export class VoicePilotService {
  static async plan(
    owner: string,
    text: string,
    context: VoiceContext = {},
    ownerEmail = '',
  ): Promise<VoicePlanResult> {
    for (const [key, draft] of drafts) if (draft.expiresAt < Date.now()) drafts.delete(key)
    const menu = await prisma.menuItem.findMany({
      where: { available: true },
      orderBy: { name: 'asc' },
    })
    const raw = await interpretVoice(
      text,
      menu.map((item) => item.name),
    )
    const supplied = Object.fromEntries(
      Object.entries(context).filter(([, value]) => value !== null && value !== undefined),
    )
    const intent = voiceIntentSchema.parse({ ...raw, ...supplied })
    if (intent.action === 'unsupported')
      return {
        kind: 'clarification',
        message:
          'El piloto admite menú, mesas, consultas de pedidos y reservas, y nuevos pedidos o reservas. No procesa cobros ni cancelaciones.',
      }
    if (intent.action === 'menu')
      return {
        kind: 'query',
        title: 'Menú de pruebas',
        lines: menu.map((item) => `${item.name}: $${item.price.toFixed(2)}`),
      }
    if (intent.action === 'tables') {
      const tables = await ReservationService.getTables()
      return {
        kind: 'query',
        title: 'Mesas de pruebas (capacidad; no confirma disponibilidad por horario)',
        lines: tables.map(
          (table) => `Mesa ${table.number}: ${table.capacity} personas, ${table.zone}`,
        ),
      }
    }
    if (intent.action === 'orders') {
      const orders = await prisma.order.findMany({
        where: intent.tableNumber ? { table: { number: intent.tableNumber } } : {},
        take: 15,
        orderBy: { createdAt: 'desc' },
        include: { table: true },
      })
      return {
        kind: 'query',
        title: 'Últimos pedidos de prueba',
        lines: orders.map(
          (order) =>
            `${order.receiptNumber}: mesa ${order.table?.number ?? '—'}, $${order.total}, ${order.paymentStatus}`,
        ),
      }
    }
    if (intent.action === 'reservations') {
      const reservations = await prisma.reservation.findMany({
        where: {
          ...(intent.date ? { date: new Date(intent.date) } : {}),
          ...(intent.tableNumber ? { table: { number: intent.tableNumber } } : {}),
        },
        take: 15,
        orderBy: { date: 'desc' },
        include: { table: true },
      })
      return {
        kind: 'query',
        title: 'Últimas reservas de prueba',
        lines: reservations.map(
          (item) =>
            `${item.date.toISOString().slice(0, 10)} ${item.time}, mesa ${item.table?.number ?? '—'}: ${item.name}, ${item.guests} personas (${item.status})`,
        ),
      }
    }
    if (!intent.tableNumber)
      return {
        kind: 'clarification',
        message: 'Indica el número de mesa en el comando o en el formulario.',
      }
    const table = await prisma.table.findUnique({ where: { number: intent.tableNumber } })
    if (!table)
      return {
        kind: 'clarification',
        message: `No existe la mesa ${intent.tableNumber} en esta base de pruebas.`,
      }
    if ([...drafts.values()].filter((item) => item.owner === owner).length >= 40)
      throw failure('Demasiados borradores. Espera a que caduquen los anteriores.', 429)
    const draft: Draft = {
      id: randomUUID(),
      owner,
      ownerEmail,
      expiresAt: Date.now() + ttl,
      action: intent.action,
      lines: [],
    }
    if (intent.action === 'create_order') {
      if (!intent.items.length)
        return {
          kind: 'clarification',
          message:
            'Indica cantidades y nombres. Ejemplo: agrega dos cafés americanos y un desayuno tradicional a la mesa cuatro.',
        }
      const selected = new Map<string, { quantity: number; name: string; price: Prisma.Decimal }>()
      for (const requested of intent.items) {
        const matches = menu.filter((item) => productMatches(requested.name, item.name))
        if (matches.length !== 1)
          return {
            kind: 'clarification',
            message: matches.length
              ? `“${requested.name}” es ambiguo. Elige: ${matches.map((item) => item.name).join(', ')}.`
              : `No encontré “${requested.name}” disponible. Consulta el menú y usa su nombre completo.`,
          }
        const item = matches[0]
        const quantity = (selected.get(item.id)?.quantity ?? 0) + requested.quantity
        if (quantity > 50) throw failure('Máximo 50 unidades por producto en el piloto.')
        selected.set(item.id, { quantity, name: item.name, price: item.price })
      }
      let total = new Prisma.Decimal(0)
      draft.lines = [`Mesa ${table.number}`]
      draft.prices = {}
      for (const [id, item] of selected) {
        total = total.plus(item.price.times(item.quantity))
        draft.prices[id] = item.price.toString()
        draft.lines.push(
          `${item.quantity} × ${item.name} — $${item.price.times(item.quantity).toFixed(2)}`,
        )
      }
      draft.lines.push(`Total: $${total.toFixed(2)}. Quedará pendiente de pago.`)
      draft.order = {
        customerName: intent.name ?? `Mesa ${table.number} (piloto)`,
        customerPhone: intent.phone ?? '',
        userId: owner,
        orderType: 'mesa',
        tableId: table.id,
        paymentMethod: 'cash',
        confirmPayment: false,
        idempotencyKey: `voice-pilot:${draft.id}`,
        items: [...selected].map(([menuItemId, item]) => ({ menuItemId, quantity: item.quantity })),
      }
    } else {
      const missing = (['date', 'time', 'guests', 'name', 'phone'] as const).filter(
        (key) => !intent[key],
      )
      const labels = {
        date: 'fecha',
        time: 'hora',
        guests: 'personas',
        name: 'nombre',
        phone: 'teléfono',
      }
      if (missing.length)
        return {
          kind: 'clarification',
          message: `Completa los datos de reserva en el formulario: ${missing.map((key) => labels[key]).join(', ')}. Usa información ficticia para el piloto.`,
        }
      ReservationService.validateSchedule(intent.date!, intent.time!)
      await ReservationService.assertTableAvailable(
        table.id,
        intent.date!,
        intent.time!,
        prisma,
        undefined,
        intent.guests!,
      )
      draft.reservation = {
        id: `c${randomBytes(12).toString('hex')}`,
        userId: owner,
        tableId: table.id,
        date: intent.date!,
        time: intent.time!,
        guests: intent.guests!,
        name: intent.name!,
        phone: intent.phone!,
        notes: 'Reserva del piloto de voz; datos de prueba.',
      }
      draft.lines = [
        `Mesa ${table.number}, ${intent.guests} personas`,
        `${intent.date} a las ${intent.time} (Colombia)`,
        `Nombre: ${intent.name}`,
        `Teléfono: ${intent.phone}`,
        'Reserva pendiente; sin cobro.',
      ]
    }
    drafts.set(draft.id, draft)
    return {
      kind: 'draft',
      id: draft.id,
      action: draft.action,
      lines: draft.lines,
      expiresAt: new Date(draft.expiresAt).toISOString(),
    }
  }

  static async confirm(owner: string, id: string) {
    const draft = drafts.get(id)
    if (!draft || draft.owner !== owner || draft.expiresAt < Date.now())
      throw failure('Borrador inexistente o caducado. Prepara y revisa otro.', 410)
    if (draft.running) return draft.running
    // Store the promise before a second confirmation can start another operation.
    const running = this.execute(draft)
    draft.running = running
    void running.catch(() => {
      if (draft.running === running) draft.running = undefined
    })
    return running
  }

  private static async execute(draft: Draft) {
    let result: { id: string; receiptNumber?: string | null }
    if (draft.order) {
      const previous = await prisma.order.findUnique({
        where: { idempotencyKey: draft.order.idempotencyKey },
      })
      if (previous) result = previous
      else {
        const items = await prisma.menuItem.findMany({
          where: { id: { in: draft.order.items.map((item) => item.menuItemId) } },
        })
        if (
          items.length !== draft.order.items.length ||
          items.some((item) => !item.available || item.price.toString() !== draft.prices?.[item.id])
        )
          throw failure('Cambió el precio o la disponibilidad. Prepara un nuevo borrador.', 409)
        result = await OrderService.create(draft.order)
      }
    } else if (draft.reservation) {
      const existing = await prisma.reservation.findUnique({ where: { id: draft.reservation.id } })
      result = existing ?? (await ReservationService.create(draft.reservation))
    } else throw failure('Borrador inválido.')
    await prisma.auditLog.upsert({
      where: { id: draft.id },
      update: {},
      create: {
        id: draft.id,
        userId: draft.owner,
        userEmail: draft.ownerEmail || 'piloto-local',
        action: 'VOICE_PILOT_CONFIRMED',
        resource: draft.action,
        resourceId: result.id,
        details: { draftId: draft.id, sandbox: true },
      },
    })
    return {
      kind: 'confirmed',
      id: result.id,
      message: draft.order
        ? `Pedido de prueba registrado: ${result.receiptNumber}. Pago pendiente.`
        : `Reserva de prueba registrada: ${result.id}.`,
      sandbox: true,
    }
  }
}
