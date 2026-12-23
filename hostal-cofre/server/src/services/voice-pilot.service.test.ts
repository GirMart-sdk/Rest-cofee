import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { VoicePilotService } from './voice-pilot.service.js'
import type { VoiceContext } from './voice-intent.js'

const mocks = vi.hoisted(() => ({
  menu: vi.fn(),
  table: vi.fn(),
  tables: vi.fn(),
  orders: vi.fn(),
  order: vi.fn(),
  reservations: vi.fn(),
  reservation: vi.fn(),
  audit: vi.fn(),
  createOrder: vi.fn(),
  createReservation: vi.fn(),
  available: vi.fn(),
  schedule: vi.fn(),
}))
vi.mock('../db.js', () => ({
  default: {
    menuItem: { findMany: mocks.menu },
    table: { findUnique: mocks.table },
    order: { findMany: mocks.orders, findUnique: mocks.order },
    reservation: { findMany: mocks.reservations, findUnique: mocks.reservation },
    auditLog: { upsert: mocks.audit },
  },
}))
vi.mock('./order.service.js', () => ({ OrderService: { create: mocks.createOrder } }))
vi.mock('./reservation.service.js', () => ({
  ReservationService: {
    getTables: mocks.tables,
    create: mocks.createReservation,
    assertTableAvailable: mocks.available,
    validateSchedule: mocks.schedule,
  },
}))

let owner: string
const products = () => [
  { id: 'coffee', name: 'Café americano', available: true, price: new Prisma.Decimal(4500) },
  { id: 'latte', name: 'Café latte', available: true, price: new Prisma.Decimal(6500) },
]
beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('VOICE_PILOT_PROVIDER', 'local')
  owner = randomUUID()
  mocks.menu.mockImplementation(async (args) => {
    const ids = args?.where?.id?.in as string[] | undefined
    return ids ? products().filter((item) => ids.includes(item.id)) : products()
  })
  mocks.table.mockResolvedValue({ id: 'table-4', number: 4, capacity: 4 })
  mocks.tables.mockResolvedValue([{ id: 'table-4', number: 4, capacity: 4, zone: 'interior' }])
  mocks.orders.mockResolvedValue([])
  mocks.reservations.mockResolvedValue([])
  mocks.order.mockResolvedValue(null)
  mocks.reservation.mockResolvedValue(null)
  mocks.audit.mockResolvedValue({})
  mocks.createOrder.mockResolvedValue({ id: 'new-order', receiptNumber: 'PILOT-1' })
  mocks.createReservation.mockResolvedValue({ id: 'new-reservation' })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})
const orderText = 'Agrega dos cafés americanos a la mesa cuatro'
const reservationText = 'Reserva la mesa cuatro mañana a las 19:00 para dos personas'
const contact = { name: 'Persona ficticia', phone: '3000000000' }
async function prepare(text: string, context: VoiceContext = {}, email = '') {
  const result = await VoicePilotService.plan(owner, text, context, email)
  if (result.kind !== 'draft') throw new Error('Se esperaba un borrador')
  return result
}

describe('ejecución controlada del piloto', () => {
  it('consulta menú, mesas, pedidos y reservas sin ejecutar escrituras', async () => {
    for (const text of [
      'Muestra el menú',
      'Muestra las mesas',
      'Muestra los pedidos de la mesa cuatro',
      'Muestra las reservas',
    ]) {
      expect(await VoicePilotService.plan(owner, text)).toMatchObject({ kind: 'query' })
    }
    expect(mocks.createOrder).not.toHaveBeenCalled()
    expect(mocks.createReservation).not.toHaveBeenCalled()
  })
  it('pide precisión para una operación excluida, una mesa ausente o cantidades faltantes', async () => {
    for (const text of [
      'Cobra la mesa cuatro',
      'Agrega dos cafés americanos',
      'Agrega café americano a la mesa cuatro',
    ]) {
      expect(await VoicePilotService.plan(owner, text)).toMatchObject({ kind: 'clarification' })
    }
  })
  it('maneja mesas inexistentes, productos ambiguos y productos desconocidos', async () => {
    mocks.table.mockResolvedValueOnce(null)
    expect(await VoicePilotService.plan(owner, orderText)).toMatchObject({ kind: 'clarification' })
    expect(await VoicePilotService.plan(owner, 'Agrega un café a la mesa cuatro')).toMatchObject({
      kind: 'clarification',
    })
    expect(
      await VoicePilotService.plan(owner, 'Agrega un producto desconocido a la mesa cuatro'),
    ).toMatchObject({ kind: 'clarification' })
  })
  it('agrega líneas repetidas, calcula con decimales y no cobra', async () => {
    const draft = await prepare('Agrega un café americano y dos cafés americanos a la mesa cuatro')
    expect(draft).toMatchObject({ kind: 'draft' })
    expect(draft.lines?.join(' ')).toContain('13500.00')
    expect(mocks.createOrder).not.toHaveBeenCalled()
    await VoicePilotService.confirm(owner, draft.id!)
    expect(mocks.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        confirmPayment: false,
        items: [{ menuItemId: 'coffee', quantity: 3 }],
      }),
    )
  })
  it('limita la cantidad agregada por producto', async () => {
    await expect(
      VoicePilotService.plan(
        owner,
        'Agrega 40 cafés americanos y 40 cafés americanos a la mesa cuatro',
      ),
    ).rejects.toMatchObject({ statusCode: 400 })
  })
  it('rechaza otro dueño y une confirmaciones simultáneas', async () => {
    const draft = await prepare(orderText)
    await expect(VoicePilotService.confirm('another-user', draft.id!)).rejects.toMatchObject({
      statusCode: 410,
    })
    const [a, b] = await Promise.all([
      VoicePilotService.confirm(owner, draft.id!),
      VoicePilotService.confirm(owner, draft.id!),
    ])
    expect(a).toEqual(b)
    expect(mocks.createOrder).toHaveBeenCalledTimes(1)
    expect(mocks.audit).toHaveBeenCalledTimes(1)
  })
  it('caduca los borradores', async () => {
    const draft = await prepare(orderText)
    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 11 * 60000)
    await expect(VoicePilotService.confirm(owner, draft.id!)).rejects.toMatchObject({
      statusCode: 410,
    })
  })
  it('revalida cambios de precio antes de crear', async () => {
    const draft = await prepare(orderText)
    mocks.menu.mockResolvedValueOnce([{ ...products()[0], price: new Prisma.Decimal(5000) }])
    await expect(VoicePilotService.confirm(owner, draft.id!)).rejects.toMatchObject({
      statusCode: 409,
    })
    expect(mocks.createOrder).not.toHaveBeenCalled()
  })
  it('pide los datos faltantes de reserva y reutiliza las validaciones existentes', async () => {
    expect(await VoicePilotService.plan(owner, reservationText)).toMatchObject({
      kind: 'clarification',
    })
    const draft = await prepare(reservationText, contact)
    expect(mocks.schedule).toHaveBeenCalled()
    expect(mocks.available).toHaveBeenCalled()
    await VoicePilotService.confirm(owner, draft.id!)
    expect(mocks.createReservation).toHaveBeenCalledTimes(1)
  })
  it('recupera una reserva ya creada cuando falló la auditoría', async () => {
    const draft = await prepare(reservationText, contact)
    mocks.audit.mockRejectedValueOnce(new Error('temporary audit failure'))
    await expect(VoicePilotService.confirm(owner, draft.id!)).rejects.toThrow(
      'temporary audit failure',
    )
    mocks.reservation.mockResolvedValueOnce({ id: 'new-reservation' })
    expect(await VoicePilotService.confirm(owner, draft.id!)).toMatchObject({
      kind: 'confirmed',
      id: 'new-reservation',
    })
    expect(mocks.createReservation).toHaveBeenCalledTimes(1)
  })
  it('recupera un pedido ya creado cuando falló la auditoría', async () => {
    const draft = await prepare(orderText, {}, 'actor@example.invalid')
    mocks.audit.mockRejectedValueOnce(new Error('temporary audit failure'))
    await expect(VoicePilotService.confirm(owner, draft.id!)).rejects.toThrow()
    mocks.order.mockResolvedValueOnce({ id: 'new-order', receiptNumber: 'PILOT-1' })
    expect(await VoicePilotService.confirm(owner, draft.id!)).toMatchObject({ kind: 'confirmed' })
    expect(mocks.createOrder).toHaveBeenCalledTimes(1)
    expect(mocks.audit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ userEmail: 'actor@example.invalid' }),
      }),
    )
  })
})
