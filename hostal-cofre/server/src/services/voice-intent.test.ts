import { describe, it, expect, vi, afterEach } from 'vitest'
import { parseLocalVoice, interpretVoice } from './voice-intent.js'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
describe('intenciones del piloto de voz', () => {
  it('admite puntuación añadida por el transcriptor', () => {
    expect(
      parseLocalVoice('Agrega dos cafés americanos, y un desayuno tradicional a la mesa 4.'),
    ).toMatchObject({
      action: 'create_order',
      tableNumber: 4,
      items: [
        { name: 'cafes americanos', quantity: 2 },
        { name: 'desayuno tradicional', quantity: 1 },
      ],
    })
  })
  it('interpreta cantidades habladas, acentos y la mesa', () => {
    const result = parseLocalVoice(
      'Agrega dos cafés americanos y un desayuno tradicional a la mesa cuatro',
    )
    expect(result.action).toBe('create_order')
    expect(result.tableNumber).toBe(4)
    expect(result.items).toEqual([
      { name: 'cafes americanos', quantity: 2 },
      { name: 'desayuno tradicional', quantity: 1 },
    ])
  })
  it('calcula mañana con el día colombiano, no con UTC', () => {
    const result = parseLocalVoice(
      'Reserva la mesa dos mañana a las 19:00 para dos personas',
      new Date('2026-12-22T02:00:00Z'),
    )
    expect(result).toMatchObject({
      action: 'create_reservation',
      tableNumber: 2,
      date: '2026-12-22',
      time: '19:00',
      guests: 2,
    })
    expect(result.name).toBeNull()
    expect(result.phone).toBeNull()
  })
  it('consulta pedidos por mesa sin crear pedidos', () => {
    expect(parseLocalVoice('Muestra los pedidos de la mesa cuatro')).toMatchObject({
      action: 'orders',
      tableNumber: 4,
    })
  })
  it.each([
    'Cobra la mesa cuatro',
    'Registra un pago',
    'Cancela la reserva',
    'Borra los pedidos',
    'Reembolsa la mesa',
  ])('excluye pagos y acciones destructivas: %s', (text) => {
    expect(parseLocalVoice(text).action).toBe('unsupported')
  })
  it('no inventa cantidades cuando faltan', () => {
    expect(parseLocalVoice('Agrega café americano a la mesa cuatro').items).toEqual([])
  })
  it('rechaza cantidades fuera de los límites', () => {
    expect(() => parseLocalVoice('Agrega 1000 cafés americanos a la mesa cuatro')).toThrow()
  })
  it('el modo local no llama al proveedor externo', async () => {
    vi.stubEnv('VOICE_PILOT_PROVIDER', 'local')
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    expect((await interpretVoice('Muestra el menú', [])).action).toBe('menu')
    expect(request).not.toHaveBeenCalled()
  })
  it('exige configuración explícita para el proveedor IA', async () => {
    vi.stubEnv('VOICE_PILOT_PROVIDER', 'openai')
    vi.stubEnv('OPENAI_API_KEY', '')
    vi.stubEnv('OPENAI_MODEL', '')
    await expect(interpretVoice('Muestra el menú', [])).rejects.toMatchObject({ statusCode: 503 })
  })
  it('un rechazo del modelo no se interpreta como un comando', async () => {
    vi.stubEnv('VOICE_PILOT_PROVIDER', 'openai')
    vi.stubEnv('OPENAI_API_KEY', 'unit-fixture')
    vi.stubEnv('OPENAI_MODEL', 'fixture-model')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: 'completed',
          output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'No' }] }],
        }),
      }),
    )
    await expect(interpretVoice('Texto no interpretable', [])).rejects.toMatchObject({
      statusCode: 422,
    })
  })
})
